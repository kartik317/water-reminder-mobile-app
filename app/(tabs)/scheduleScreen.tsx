import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { useEffect, useRef, useState } from "react";
import { Alert, Animated, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { configureReanimatedLogger } from 'react-native-reanimated';

configureReanimatedLogger({
  strict: false,
});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

interface NotificationTimer {
  id: number;
  name: string;
  hour: number;
  minute: number;
  isActive: boolean;
  notificationId?: string | null;
}

export default function TimerScreen() {
  const [timers, setTimers] = useState<NotificationTimer[]>([]);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [editingTimer, setEditingTimer] = useState<NotificationTimer | null>(null);
  const [newTimerName, setNewTimerName] = useState<string>("");
  const [newTimerHour, setNewTimerHour] = useState<string>("8");
  const [newTimerMinute, setNewTimerMinute] = useState<string>("00");
  const [currentTime, setCurrentTime] = useState<Date>(new Date());

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Floating animation
  const floatingAnims = useRef([...Array(6)].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    floatingAnims.forEach((anim, index) => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: 1,
            duration: 3000 + index * 500,
            useNativeDriver: true,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 3000 + index * 500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    });
  }, []);

  useEffect(() => {
    const requestPermissions = async () => {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Please enable notifications in your device settings to receive water reminders.',
          [{ text: 'OK' }]
        );
      }
    };

    requestPermissions();
  }, []);

  const scheduleNotification = async (timer: NotificationTimer): Promise<string | null> => {
    try {
      if (timer.notificationId) {
        await Notifications.cancelScheduledNotificationAsync(timer.notificationId);
      }

      const now = new Date();
      const scheduledTime = new Date();
      scheduledTime.setHours(timer.hour, timer.minute, 0, 0);

      if (scheduledTime <= now) {
        scheduledTime.setDate(scheduledTime.getDate() + 1);
      }

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: "💧 Time to Drink Water!",
          body: `${timer.name} - Stay hydrated and healthy!`,
          sound: true,
          priority: Notifications.AndroidNotificationPriority.HIGH,
          categoryIdentifier: "water-reminder",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: timer.hour,
          minute: timer.minute,
        },
      });

      return notificationId;
    } catch (error) {
      console.error("Error scheduling notification:", error);
      return null;
    }
  };

  const cancelNotification = async (notificationId: string) => {
    try {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
    } catch (error) {
      console.error("Error cancelling notification:", error);
    }
  };

  useEffect(() => {
    const loadTimers = async () => {
      try {
        const savedTimers = await AsyncStorage.getItem("notification_timers");
        if (savedTimers !== null) {
          const parsedTimers: NotificationTimer[] = JSON.parse(savedTimers);

          const pending = await Notifications.getAllScheduledNotificationsAsync();
          for (const n of pending) {
            await Notifications.cancelScheduledNotificationAsync(n.identifier);
          }

          for (const timer of parsedTimers) {
            if (timer.isActive) {
              const newNotificationId = await scheduleNotification(timer);
              if (newNotificationId) {
                timer.notificationId = newNotificationId;
              }
            }
          }

          setTimers(parsedTimers);
          await AsyncStorage.setItem("notification_timers", JSON.stringify(parsedTimers));
        }
      } catch (error) {
        console.error("Error loading timers:", error);
      }
    };
    loadTimers();
  }, []);

  useEffect(() => {
    const saveTimers = async () => {
      try {
        await AsyncStorage.setItem("notification_timers", JSON.stringify(timers));
      } catch (error) {
        console.error("Error saving timers:", error);
      }
    };

    if (timers.length > 0 || timers.length === 0) {
      saveTimers();
    }
  }, [timers]);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const addTimer = async (): Promise<void> => {
    const hour = parseInt(newTimerHour);
    const minute = parseInt(newTimerMinute);

    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      Alert.alert("Invalid Time", "Please enter a valid time (Hour: 0-23, Minute: 0-59).");
      return;
    }

    const newTimer: NotificationTimer = {
      id: Date.now(),
      name: newTimerName || `Notification ${timers.length + 1}`,
      hour,
      minute,
      isActive: true,
      notificationId: undefined,
    };

    const notificationId = await scheduleNotification(newTimer);
    if (notificationId) {
      newTimer.notificationId = notificationId;
    }

    setTimers([...timers, newTimer]);
    setShowAddModal(false);
    setNewTimerName("");
    setNewTimerHour("8");
    setNewTimerMinute("00");

    Alert.alert(
      "Notification Added",
      `"${newTimer.name}" has been scheduled for ${formatTime(hour, minute)} daily.`,
      [{ text: "OK" }]
    );
  };

  const editTimer = async (): Promise<void> => {
    if (!editingTimer) return;

    const hour = parseInt(newTimerHour);
    const minute = parseInt(newTimerMinute);

    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      Alert.alert("Invalid Time", "Please enter a valid time (Hour: 0-23, Minute: 0-59).");
      return;
    }

    const updatedTimer = {
      ...editingTimer,
      name: newTimerName || editingTimer.name,
      hour,
      minute,
    };

    const notificationId = await scheduleNotification(updatedTimer);
    if (notificationId) {
      updatedTimer.notificationId = notificationId;
    }

    setTimers(prevTimers =>
      prevTimers.map(timer =>
        timer.id === editingTimer.id ? updatedTimer : timer
      )
    );

    setShowEditModal(false);
    setEditingTimer(null);
    setNewTimerName("");
    setNewTimerHour("8");
    setNewTimerMinute("00");
  };

  const toggleTimer = async (id: number): Promise<void> => {
    const timer = timers.find(t => t.id === id);
    if (!timer) return;

    if (timer.isActive) {
      if (timer.notificationId) {
        await cancelNotification(timer.notificationId);
      }

      setTimers(prevTimers =>
        prevTimers.map(timer =>
          timer.id === id
            ? { ...timer, isActive: false, notificationId: undefined }
            : timer
        )
      );
    } else {
      const notificationId = await scheduleNotification(timer);

      setTimers(prevTimers =>
        prevTimers.map(timer =>
          timer.id === id
            ? { ...timer, isActive: true, notificationId }
            : timer
        )
      );
    }
  };

  const deleteTimer = (id: number): void => {
    Alert.alert(
      "Delete Notification",
      "Are you sure you want to delete this notification?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const timer = timers.find(t => t.id === id);

            if (timer?.notificationId) {
              await cancelNotification(timer.notificationId);
            }

            setTimers(prevTimers => prevTimers.filter(timer => timer.id !== id));
          }
        }
      ]
    );
  };

  const openEditModal = (timer: NotificationTimer): void => {
    setEditingTimer(timer);
    setNewTimerName(timer.name);
    setNewTimerHour(timer.hour.toString());
    setNewTimerMinute(timer.minute.toString().padStart(2, '0'));
    setShowEditModal(true);
  };

  const formatTime = (hour: number, minute: number): string => {
    const period = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
  };

  const getTimeUntilNext = (hour: number, minute: number): string => {
    const now = new Date();
    const target = new Date();
    target.setHours(hour, minute, 0, 0);

    if (target <= now) {
      target.setDate(target.getDate() + 1);
    }

    const diff = target.getTime() - now.getTime();
    const hoursLeft = Math.floor(diff / (1000 * 60 * 60));
    const minutesLeft = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    return `${hoursLeft}h ${minutesLeft}m`;
  };

  const getTimerStatus = (timer: NotificationTimer): { text: string; color: string; bgColor: string } => {
    if (!timer.isActive) {
      return { text: 'Inactive', color: 'text-gray-600', bgColor: 'bg-gray-700' };
    }

    return { text: 'Active', color: 'text-green-400', bgColor: 'bg-green-900/30' };
  };

  return (
    <View className="flex-1 bg-neutral-900">
      {/* Floating Bubbles Background */}
      <View className="absolute inset-0">
        {floatingAnims.map((anim, index) => {
          const translateY = anim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, -50],
          });
          
          return (
            <Animated.View
              key={index}
              className="absolute rounded-full bg-blue-400/10"
              style={{
                width: 60 + index * 20,
                height: 60 + index * 20,
                left: `${10 + index * 15}%`,
                top: `${10 + index * 15}%`,
                transform: [{ translateY }],
              }}
            />
          );
        })}
      </View>

      <View className="flex-1 p-4 pb-24">
        {/* Header */}
        <View className="items-center mb-4 mt-8">
          <Text className="text-4xl font-bold text-center mb-2 text-white">
            🔔 Reminders
          </Text>
          <Text className="text-sm text-blue-300">
            Never forget to stay hydrated
          </Text>
        </View>

        {/* Current Time Display */}
        <View className="px-6 py-3 rounded-2xl mb-4 shadow-lg bg-white/10">
          <Text className="text-lg text-center font-semibold text-white">
            Current Time: {formatTime(currentTime.getHours(), currentTime.getMinutes())}
          </Text>
        </View>

        {/* Add Notification Button */}
        <Pressable
          className="px-8 py-4 rounded-2xl shadow-lg mb-4 bg-cyan-600"
          onPress={() => setShowAddModal(true)}
          style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
        >
          <Text className="text-white text-lg font-bold text-center">➕ Add Reminder</Text>
        </Pressable>

        {/* Info Text */}
        <View className="px-4 py-3 rounded-2xl mb-4 bg-blue-900/30">
          <Text className="text-sm text-center text-blue-300">
            💡 Reminders work even when the app is closed
          </Text>
        </View>

        {/* Notifications List */}
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
          {timers.length === 0 ? (
            <View className="p-8 rounded-2xl items-center shadow-lg bg-white/10">
              <Text className="text-6xl mb-4">⏰</Text>
              <Text className="text-center text-gray-300 text-base">
                No reminders set yet
              </Text>
              <Text className="text-center text-gray-400 text-sm mt-2">
                Tap "Add Reminder" to create one!
              </Text>
            </View>
          ) : (
            timers.map((timer) => {
              const status = getTimerStatus(timer);
              return (
                <View 
                  key={timer.id} 
                  className="p-5 rounded-2xl mb-4 shadow-lg bg-white/10"
                >
                  <View className="flex-row justify-between items-center mb-3">
                    <Text className="text-lg font-bold flex-1 text-white">
                      {timer.name}
                    </Text>
                    <View className={`px-3 py-1 rounded-full ${status.bgColor}`}>
                      <Text className={`text-xs font-semibold ${status.color}`}>
                        {status.text}
                      </Text>
                    </View>
                  </View>

                  <Text className="text-3xl font-mono font-bold mb-2 text-center text-white">
                    {formatTime(timer.hour, timer.minute)}
                  </Text>

                  {timer.isActive && (
                    <View className="bg-green-900/30 px-3 py-2 rounded-xl mb-3">
                      <Text className="text-sm text-green-400 text-center font-semibold">
                        ✅ Next in: {getTimeUntilNext(timer.hour, timer.minute)}
                      </Text>
                    </View>
                  )}

                  {!timer.isActive && (
                    <View className="bg-gray-700 px-3 py-2 rounded-xl mb-3">
                      <Text className="text-sm text-gray-400 text-center font-semibold">
                        ❌ Disabled
                      </Text>
                    </View>
                  )}

                  <View className="flex-row justify-between gap-2">
                    <Pressable
                      className={`px-3 py-2 rounded-xl flex-1 ${
                        timer.isActive ? 'bg-orange-500' : 'bg-green-600'
                      }`}
                      onPress={() => toggleTimer(timer.id)}
                      style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
                    >
                      <Text className="text-white font-bold text-center text-sm">
                        {timer.isActive ? 'Disable' : 'Enable'}
                      </Text>
                    </Pressable>

                    <Pressable
                      className="px-3 py-2 rounded-xl flex-1 bg-cyan-600"
                      onPress={() => openEditModal(timer)}
                      style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
                    >
                      <Text className="text-white font-bold text-center text-sm">Edit</Text>
                    </Pressable>

                    <Pressable
                      className="bg-red-500 px-3 py-2 rounded-xl flex-1"
                      onPress={() => deleteTimer(timer.id)}
                      style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
                    >
                      <Text className="text-white font-bold text-center text-sm">Delete</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* Add Notification Modal */}
      <Modal
        visible={showAddModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowAddModal(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/60 px-6">
          <View className="w-full max-w-sm p-8 rounded-3xl shadow-2xl bg-neutral-800">
            <Text className="text-3xl font-bold mb-6 text-center text-white">
              ➕ New Reminder
            </Text>

            <Text className="text-sm font-semibold mb-2 text-blue-300">
              Reminder Name:
            </Text>
            <TextInput
              className="px-4 py-4 text-base rounded-xl mb-4 bg-neutral-700 text-white border-2 border-neutral-600"
              value={newTimerName}
              onChangeText={setNewTimerName}
              placeholder="e.g. Morning Water"
              placeholderTextColor="#9CA3AF"
            />

            <Text className="text-sm font-semibold mb-2 text-blue-300">
              Set Time (24-hour format):
            </Text>
            <View className="flex-row items-center justify-between mb-4">
              <View className="flex-1 mr-2">
                <Text className="text-center mb-1 text-xs text-gray-400">Hour (0-23)</Text>
                <TextInput
                  className="px-4 py-4 text-xl font-bold text-center rounded-xl bg-neutral-700 text-white border-2 border-neutral-600"
                  value={newTimerHour}
                  onChangeText={setNewTimerHour}
                  keyboardType="numeric"
                  maxLength={2}
                  placeholder="08"
                  placeholderTextColor="#9CA3AF"
                />
              </View>

              <Text className="text-3xl font-bold mx-2 text-white">:</Text>

              <View className="flex-1 ml-2">
                <Text className="text-center mb-1 text-xs text-gray-400">Minute (0-59)</Text>
                <TextInput
                  className="px-4 py-4 text-xl font-bold text-center rounded-xl bg-neutral-700 text-white border-2 border-neutral-600"
                  value={newTimerMinute}
                  onChangeText={setNewTimerMinute}
                  keyboardType="numeric"
                  maxLength={2}
                  placeholder="00"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
            </View>

            <View className="px-4 py-3 rounded-xl mb-6 bg-blue-900/30">
              <Text className="text-sm text-center font-semibold text-blue-300">
                Preview: {formatTime(parseInt(newTimerHour) || 0, parseInt(newTimerMinute) || 0)}
              </Text>
            </View>

            <View className="flex-row gap-3">
              <Pressable
                className="flex-1 py-3 rounded-xl bg-neutral-700"
                onPress={() => {
                  setShowAddModal(false);
                  setNewTimerName("");
                  setNewTimerHour("8");
                  setNewTimerMinute("00");
                }}
                style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
              >
                <Text className="text-center font-bold text-white">
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                className="flex-1 py-3 rounded-xl bg-cyan-600"
                onPress={addTimer}
                style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
              >
                <Text className="text-white text-center font-bold">Add</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Notification Modal */}
      <Modal
        visible={showEditModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowEditModal(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/60 px-6">
          <View className="w-full max-w-sm p-8 rounded-3xl shadow-2xl bg-neutral-800">
            <Text className="text-3xl font-bold mb-6 text-center text-white">
              ✏️ Edit Reminder
            </Text>

            <Text className="text-sm font-semibold mb-2 text-blue-300">
              Reminder Name:
            </Text>
            <TextInput
              className="px-4 py-4 text-base rounded-xl mb-4 bg-neutral-700 text-white border-2 border-neutral-600"
              value={newTimerName}
              onChangeText={setNewTimerName}
              placeholder="Enter reminder name"
              placeholderTextColor="#9CA3AF"
            />

            <Text className="text-sm font-semibold mb-2 text-blue-300">
              Set Time (24-hour format):
            </Text>
            <View className="flex-row items-center justify-between mb-4">
              <View className="flex-1 mr-2">
                <Text className="text-center mb-1 text-xs text-gray-400">Hour (0-23)</Text>
                <TextInput
                  className="px-4 py-4 text-xl font-bold text-center rounded-xl bg-neutral-700 text-white border-2 border-neutral-600"
                  value={newTimerHour}
                  onChangeText={setNewTimerHour}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>

              <Text className="text-3xl font-bold mx-2 text-white">:</Text>

              <View className="flex-1 ml-2">
                <Text className="text-center mb-1 text-xs text-gray-400">Minute (0-59)</Text>
                <TextInput
                  className="px-4 py-4 text-xl font-bold text-center rounded-xl bg-neutral-700 text-white border-2 border-neutral-600"
                  value={newTimerMinute}
                  onChangeText={setNewTimerMinute}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>
            </View>

            <View className="px-4 py-3 rounded-xl mb-6 bg-blue-900/30">
              <Text className="text-sm text-center font-semibold text-blue-300">
                Preview: {formatTime(parseInt(newTimerHour) || 0, parseInt(newTimerMinute) || 0)}
              </Text>
            </View>

            <View className="flex-row gap-3">
              <Pressable
                className="flex-1 py-3 rounded-xl bg-neutral-700"
                onPress={() => {
                  setShowEditModal(false);
                  setEditingTimer(null);
                  setNewTimerName("");
                  setNewTimerHour("8");
                  setNewTimerMinute("00");
                }}
                style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
              >
                <Text className="text-center font-bold text-white">
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                className="flex-1 py-3 rounded-xl bg-cyan-600"
                onPress={editTimer}
                style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
              >
                <Text className="text-white text-center font-bold">Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Modal,
  Pressable,
  Text,
  TextInput,
  View
} from "react-native";

// Define interface for stored data
interface WaterTrackerData {
  glasses?: number;
  goal?: number;
  streak?: number;
  goalCompletedToday?: boolean;
  lastCompletionDate?: string | null;
  todayDate?: string | null;
}

export default function App() {
  // ... rest of your code
  const [glasses, setGlasses] = useState(0);
  const [goal, setGoal] = useState(8);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [newGoal, setNewGoal] = useState("8");
  const [streak, setStreak] = useState(0);
  const [goalCompletedToday, setGoalCompletedToday] = useState(false);
  const [lastCompletionDate, setLastCompletionDate] = useState<string | null>(null);
  const [todayDate, setTodayDate] = useState<string | null>(null);

  // Animation values
  const waterFillAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const rippleAnim = useRef(new Animated.Value(0)).current;
  const celebrationScale = useRef(new Animated.Value(0)).current;
  const floatingAnims = useRef([...Array(4)].map(() => new Animated.Value(0))).current;

  // Get today's date as a string (YYYY-MM-DD)
  const getTodayString = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  // Load data from storage on mount
  useEffect(() => {
    loadData();
  }, []);

  // Save data whenever it changes
  useEffect(() => {
    if (todayDate !== null) {
      saveData();
    }
  }, [glasses, goal, streak, goalCompletedToday, lastCompletionDate, todayDate]);

  const loadData = async () => {
    try {
      const today = getTodayString();

      const storedData = await AsyncStorage.getItem('@waterTracker');
      const stored = storedData ? JSON.parse(storedData) : {};

      const storedGlasses = stored.glasses || 0;
      const storedGoal = stored.goal || 8;
      const storedStreak = stored.streak || 0;
      const storedGoalCompleted = stored.goalCompletedToday || false;
      const storedLastCompletion = stored.lastCompletionDate || null;
      const storedDate = stored.todayDate || today;

      // Check if it's a new day
      if (storedDate !== today) {
        // New day - check if streak should continue or reset
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayString = yesterday.toISOString().split('T')[0];

        let newStreak = storedStreak;

        // If last completion was yesterday and goal was completed, keep streak
        // Otherwise reset streak
        if (storedLastCompletion === yesterdayString && storedGoalCompleted) {
          // Streak continues, keep the number
        } else if (storedLastCompletion !== today) {
          // Streak broken
          newStreak = 0;
        }

        // Reset daily progress
        setGlasses(0);
        setGoal(storedGoal);
        setStreak(newStreak);
        setGoalCompletedToday(false);
        setLastCompletionDate(storedLastCompletion);
        setTodayDate(today);
      } else {
        // Same day - restore everything
        setGlasses(storedGlasses);
        setGoal(storedGoal);
        setStreak(storedStreak);
        setGoalCompletedToday(storedGoalCompleted);
        setLastCompletionDate(storedLastCompletion);
        setTodayDate(storedDate);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      setTodayDate(getTodayString());
    }
  };

  const saveData = async () => {
    await AsyncStorage.setItem('@waterTracker', JSON.stringify({
      glasses,
      goal,
      streak,
      goalCompletedToday,
      lastCompletionDate,
      todayDate
    }));
  };

  useEffect(() => {
    if (glasses > 0 && glasses === goal && !goalCompletedToday) {
      const today = getTodayString();

      setStreak(streak + 1);
      setGoalCompletedToday(true);
      setLastCompletionDate(today);
      setShowCompletionModal(true);

      Animated.spring(celebrationScale, {
        toValue: 1,
        friction: 4,
        tension: 40,
        useNativeDriver: true,
      }).start();
    }
  }, [glasses, goal, goalCompletedToday, streak]);

  // Water fill animation
  useEffect(() => {
    const progressPercentage = Math.min((glasses / goal) * 100, 100);
    Animated.timing(waterFillAnim, {
      toValue: progressPercentage,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [glasses, goal]);

  // Pulse animation for streak
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Floating bubbles animation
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

  const addGlass = () => {
    setGlasses(glasses + 1);

    rippleAnim.setValue(0);
    Animated.timing(rippleAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  };

  const updateGoal = () => {
    const goalValue = parseInt(newGoal);
    if (goalValue > 0 && goalValue <= 20) {
      setGoal(goalValue);
      setShowGoalModal(false);
    } else {
      Alert.alert("Invalid Goal", "Please enter a goal between 1 and 20 glasses.");
    }
  };

  const progressPercentage = Math.min((glasses / goal) * 100, 100);

  return (
    <View className="flex-1 justify-center items-center px-4 py-8">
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

      {/* App Title */}
      <Text className="font-bold text-3xl text-white mb-1 text-center mt-4">
        Water Tracker
      </Text>
      <Text className="text-xs text-blue-300 mb-4">
        Stay hydrated, stay healthy
      </Text>

      {/* Streak Display with pulse animation */}
      <View className="flex-row items-center mb-4 px-4 py-2 rounded-xl shadow-lg bg-white/10">
        <Animated.Text
          style={{
            transform: [{ scale: pulseAnim }],
            fontSize: 24
          }}
        >
          🔥
        </Animated.Text>
        <View className="ml-2">
          <Text className="text-2xl font-bold text-white">
            {streak}
          </Text>
          <Text className="text-xs text-blue-300">
            Day Streak
          </Text>
        </View>
      </View>

      {/* Water Glass Visual with animated fill */}
      <View className="relative mb-4">
        {/* Ripple effect */}
        <Animated.View
          className="absolute inset-0 rounded-full"
          style={{
            transform: [
              {
                scale: rippleAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 2],
                })
              }
            ],
            opacity: rippleAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.7, 0],
            }),
          }}
        />

        <View className="w-24 h-32 rounded-b-3xl rounded-t-lg overflow-hidden bg-white/10 border-2 border-blue-400/30 shadow-xl">
          <Animated.View
            className="bg-cyan-400"
            style={{
              position: 'absolute',
              bottom: 0,
              width: '100%',
              height: waterFillAnim.interpolate({
                inputRange: [0, 100],
                outputRange: ['0%', '100%'],
              }),
            }}
          />
        </View>
      </View>

      <Text className="text-3xl font-bold text-white my-2">
        {glasses} <Text className="text-xl opacity-50">/</Text> {goal}
      </Text>
      <Text className="text-xs text-blue-300 mb-3">
        glasses today
      </Text>

      {/* Progress Bar */}
      <View className="w-full h-2 rounded-full mb-1 overflow-hidden bg-white/10">
        <Animated.View
          className="bg-cyan-500"
          style={{
            height: '100%',
            width: waterFillAnim.interpolate({
              inputRange: [0, 100],
              outputRange: ['0%', '100%'],
            }),
            borderRadius: 9999,
          }}
        />
      </View>

      <Text className="text-base mb-5 text-blue-200 font-semibold">
        {Math.round(progressPercentage)}% Complete
      </Text>

      {/* Add Glass Button */}
      <Pressable
        className="w-full px-6 py-3 rounded-xl shadow-lg mb-2 bg-cyan-600"
        onPress={addGlass}
        style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      >
        <Text className="text-white text-base font-bold text-center">💧 Add Glass</Text>
      </Pressable>

      {/* Set Goal Button */}
      <Pressable
        className="w-full px-6 py-3 rounded-xl shadow-lg mb-2 bg-emerald-600"
        onPress={() => {
          setNewGoal(goal.toString());
          setShowGoalModal(true);
        }}
        style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
      >
        <Text className="text-white text-base font-bold text-center">🎯 Set Goal</Text>
      </Pressable>

      {/* Goal Setting Modal */}
      <Modal
        visible={showGoalModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowGoalModal(false)}
      >
        <View className="flex-1 justify-center items-center bg-black/60 px-6">
          <View className="w-full max-w-sm p-6 rounded-2xl shadow-2xl bg-neutral-800">
            <Text className="text-2xl font-bold mb-4 text-center text-white">
              🎯 Set Your Daily Goal
            </Text>

            <Text className="text-sm font-semibold mb-2 text-blue-300">
              Glasses per day:
            </Text>
            <TextInput
              className="px-4 py-3 text-base rounded-xl mb-4 bg-neutral-700 text-white border-2 border-neutral-600"
              value={newGoal}
              onChangeText={setNewGoal}
              keyboardType="numeric"
              placeholder="Enter goal (1-20)"
              placeholderTextColor="#9CA3AF"
              maxLength={2}
            />

            <View className="flex-row gap-3">
              <Pressable
                className="flex-1 py-3 rounded-xl bg-neutral-700"
                onPress={() => setShowGoalModal(false)}
                style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
              >
                <Text className="text-center font-bold text-white">
                  Cancel
                </Text>
              </Pressable>

              <Pressable
                className="flex-1 py-3 rounded-xl bg-cyan-600"
                onPress={updateGoal}
                style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1 }]}
              >
                <Text className="text-white text-center font-bold">Save</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Goal Completion Modal */}
      <Modal
        visible={showCompletionModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          setShowCompletionModal(false);
          celebrationScale.setValue(0);
        }}
      >
        <View className="flex-1 justify-center items-center bg-black/60 px-6">
          <Animated.View
            className="w-full max-w-sm p-6 rounded-2xl shadow-2xl items-center bg-neutral-800"
            style={{
              transform: [{ scale: celebrationScale }],
            }}
          >
            <Text className="text-6xl mb-3">🎉</Text>
            <Text className="text-2xl font-bold mb-2 text-center text-white">
              Goal Completed!
            </Text>
            <Text className="text-sm text-center mb-3 text-gray-300">
              You've reached your daily water goal of {goal} glasses!
            </Text>
            <View className="flex-row items-center mb-4 px-3 py-2 rounded-xl bg-orange-500/20">
              <Text className="text-3xl mr-2">🔥</Text>
              <Text className="text-xl font-bold text-white">
                {streak} Day Streak!
              </Text>
            </View>

            <Pressable
              className="px-8 py-3 rounded-xl shadow-lg bg-cyan-600"
              onPress={() => {
                setShowCompletionModal(false);
                celebrationScale.setValue(0);
              }}
              style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }]}
            >
              <Text className="text-white text-base font-bold">Awesome! 🎊</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}
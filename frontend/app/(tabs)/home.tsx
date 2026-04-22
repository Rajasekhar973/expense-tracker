import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { useFocusEffect } from "@react-navigation/native";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BarChart, PieChart } from "react-native-chart-kit";
import RNPickerSelect from "react-native-picker-select";
import api, { apiBaseUrl } from "../../services/api";

type Transaction = {
  amount: number;
  category?: string;
  date: string;
  description?: string;
  source?: string;
  type: "income" | "expense";
};

type Budget = {
  amount: number;
  category: string;
};

type ToastMessage = {
  message: string;
  title: string;
  tone: "danger" | "warning" | "info";
};

type UserSettings = {
  balanceAlertThreshold: number;
  categoryAlertThreshold: number;
  currency: string;
  reminderEnabled: boolean;
  reminderHour: number;
  reminderMinute: number;
  suspiciousMinAmount: number;
  suspiciousMultiplier: number;
  timezone: string;
};

const screenWidth = Dimensions.get("window").width;

const defaultExpenseCategories = ["Housing", "Food", "Healthcare", "Transportation", "Entertainment", "Shopping", "Saving"];
const incomeSources = ["Salary", "Freelance", "Business", "Rental Income", "Investment", "Bonus", "Gift", "Other"];
const categoryColors = ["#2563EB", "#16A34A", "#DC2626", "#F59E0B", "#7C3AED", "#EC4899", "#0EA5E9", "#14B8A6", "#A855F7", "#F97316"];

const chartConfig = {
  backgroundGradientFrom: "#FFFFFF",
  backgroundGradientTo: "#FFFFFF",
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(29,78,216,${opacity})`,
  labelColor: (opacity = 1) => `rgba(71,85,105,${opacity})`,
  fillShadowGradient: "#3B82F6",
  fillShadowGradientOpacity: 1,
  barPercentage: 0.6,
  propsForBackgroundLines: { stroke: "#E2E8F0", strokeDasharray: "" },
  propsForLabels: { fontSize: 11 },
};

export default function Home() {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expenseModal, setExpenseModal] = useState(false);
  const [incomeModal, setIncomeModal] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<ToastMessage | null>(null);
  const [username, setUsername] = useState("");
  const [userId, setUserId] = useState<number | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Housing");
  const [customCategory, setCustomCategory] = useState("");
  const [description, setDescription] = useState("");
  const [expenseDate, setExpenseDate] = useState(new Date());
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeSource, setIncomeSource] = useState("Salary");
  const [incomeDescription, setIncomeDescription] = useState("");
  const [incomeDate, setIncomeDate] = useState(new Date());
  const [activeDatePicker, setActiveDatePicker] = useState<"expense" | "income" | null>(null);
  const [reportMonth, setReportMonth] = useState(`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`);
  const [settings, setSettings] = useState<UserSettings>({
    balanceAlertThreshold: 90,
    categoryAlertThreshold: 90,
    currency: "INR",
    reminderEnabled: true,
    reminderHour: 18,
    reminderMinute: 0,
    suspiciousMinAmount: 2000,
    suspiciousMultiplier: 2.5,
    timezone: "Asia/Kolkata",
  });

  const loadDashboardData = useCallback(async (activeUserId: number) => {
    try {
      const [transactionRes, budgetRes] = await Promise.all([
        api.get(`/transactions?userId=${activeUserId}`),
        api.get(`/budgets?userId=${activeUserId}`),
      ]);
      setTransactions(transactionRes.data);
      setBudgets(budgetRes.data);
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to load dashboard data");
    }
  }, []);

  const loadSettings = useCallback(async (activeUserId: number) => {
    try {
      const res = await api.get(`/users/settings?userId=${activeUserId}`);
      setSettings(res.data);
    } catch (error) {
      console.error(error);
    }
  }, []);

  useEffect(() => {
    const loadUser = async () => {
      const user = await AsyncStorage.getItem("user");
      if (!user) return;
      const parsed = JSON.parse(user);
      setUsername(parsed.name);
      setUserId(Number(parsed.id));
      await AsyncStorage.setItem("transactionsKey", `transactions_${parsed.email}`);
    };
    void loadUser();
  }, []);

  useEffect(() => {
    if (!userId) return;
    void loadDashboardData(userId);
    void loadSettings(userId);
  }, [loadDashboardData, loadSettings, userId]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        return;
      }
      void loadDashboardData(userId);
      void loadSettings(userId);
    }, [loadDashboardData, loadSettings, userId])
  );

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const isSameDay = (value: string, date: Date) => {
    const transactionDate = new Date(value);
    return (
      transactionDate.getDate() === date.getDate() &&
      transactionDate.getMonth() === date.getMonth() &&
      transactionDate.getFullYear() === date.getFullYear()
    );
  };

  const isSameMonth = (value: string, date: Date) => {
    const transactionDate = new Date(value);
    return (
      transactionDate.getMonth() === date.getMonth() &&
      transactionDate.getFullYear() === date.getFullYear()
    );
  };

  const today = new Date();
  const expenseCategories = Array.from(
    new Set([
      ...defaultExpenseCategories,
      ...budgets.map((budget) => budget.category),
      ...transactions
        .filter((transaction) => transaction.type === "expense" && transaction.category)
        .map((transaction) => transaction.category as string),
    ])
  ).filter(Boolean);
  const currentMonthTransactions = transactions.filter((transaction) => isSameMonth(transaction.date, today));
  const previousMonthTransactions = transactions.filter((transaction) => !isSameMonth(transaction.date, today));
  const expenseTransactions = currentMonthTransactions.filter((transaction) => transaction.type === "expense");
  const totalExpense = expenseTransactions.reduce((sum, transaction) => sum + transaction.amount, 0);
  const totalIncome = currentMonthTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const carryForwardBalance = previousMonthTransactions.reduce(
    (sum, transaction) => sum + (transaction.type === "income" ? transaction.amount : -transaction.amount),
    0
  );
  const balance = carryForwardBalance + totalIncome - totalExpense;
  const todayExpense = expenseTransactions.filter((transaction) => isSameDay(transaction.date, today)).reduce((sum, transaction) => sum + transaction.amount, 0);
  const budgetLookup = budgets.reduce<Record<string, number>>((map, budget) => {
    map[budget.category] = budget.amount;
    return map;
  }, {});
  const spentByCategory = expenseCategories.reduce<Record<string, number>>((map, item) => {
    map[item] = expenseTransactions.filter((transaction) => transaction.category === item).reduce((sum, transaction) => sum + transaction.amount, 0);
    return map;
  }, {});
  const exceededBudgets = expenseCategories
    .map((item) => {
      const budget = budgetLookup[item] || 0;
      const spent = spentByCategory[item] || 0;
      return {
        amountExceeded: spent - budget,
        budget,
        category: item,
        exceeded: budget > 0 && spent > budget,
        spent,
      };
    })
    .filter((item) => item.exceeded);
  const dailyExpenseTotals = expenseTransactions.reduce<Record<string, number>>((map, transaction) => {
    const key = new Date(transaction.date).toDateString();
    map[key] = (map[key] || 0) + transaction.amount;
    return map;
  }, {});
  const dailyExpenseValues = Object.values(dailyExpenseTotals);
  const averageDailyExpense = dailyExpenseValues.length > 0 ? dailyExpenseValues.reduce((sum, total) => sum + total, 0) / dailyExpenseValues.length : 0;
  const todayCategoryData = expenseCategories.map((item) => expenseTransactions.filter((transaction) => transaction.category === item && isSameDay(transaction.date, today)).reduce((sum, transaction) => sum + transaction.amount, 0));
  const weeklyLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weeklyData = weeklyLabels.map((_, index) => {
    const date = new Date();
    const first = today.getDate() - today.getDay() + index + 1;
    date.setDate(first);
    return expenseTransactions.filter((transaction) => isSameDay(transaction.date, date)).reduce((sum, transaction) => sum + transaction.amount, 0);
  });
  const daysInCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const currentMonthDayLabels = Array.from({ length: daysInCurrentMonth }, (_, index) => String(index + 1));
  const currentMonthDailyData = currentMonthDayLabels.map((_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), index + 1);
    return expenseTransactions.filter((transaction) => isSameDay(transaction.date, date)).reduce((sum, transaction) => sum + transaction.amount, 0);
  });
  const currentMonthChartWidth = Math.max(screenWidth - 56, currentMonthDayLabels.length * 38);
  const monthlyLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthlyData = monthlyLabels.map((_, index) =>
    transactions
      .filter(
        (transaction) =>
          transaction.type === "expense" &&
          new Date(transaction.date).getMonth() === index &&
          new Date(transaction.date).getFullYear() === today.getFullYear()
      )
      .reduce((sum, transaction) => sum + transaction.amount, 0)
  );
  const pieData = expenseCategories.map((item, index) => ({
    amount: spentByCategory[item] || 0,
    color: categoryColors[index % categoryColors.length],
    legendFontColor: "#333",
    legendFontSize: 12,
    name: item,
  }));
  const chartData = pieData.some((item) => item.amount > 0)
    ? pieData
        .filter((item) => item.amount > 0)
        .sort((a, b) => b.amount - a.amount)
    : [{ amount: 1, color: "#ccc", legendFontColor: "#333", legendFontSize: 12, name: "No Data" }];
  const totalPieAmount = chartData.reduce((sum, item) => sum + item.amount, 0);
  const pieLegendData = chartData.map((item) => ({
    ...item,
    percentage: totalPieAmount > 0 ? (item.amount / totalPieAmount) * 100 : 0,
  }));

  const showToast = (title: string, message: string, tone: ToastMessage["tone"]) => setToastMessage({ message, title, tone });

  const formatDisplayDate = (value: Date) =>
    value.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  const handleDateChange = (type: "expense" | "income", event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setActiveDatePicker(null);
    }

    if (event.type === "dismissed" || !selectedDate) {
      return;
    }

    if (type === "expense") {
      setExpenseDate(selectedDate);
      return;
    }

    setIncomeDate(selectedDate);
  };

  const setTodayDate = (type: "expense" | "income") => {
    const todayDate = new Date();
    if (type === "expense") {
      setExpenseDate(todayDate);
    } else {
      setIncomeDate(todayDate);
    }
    setActiveDatePicker(null);
  };

  const buildReportUrl = (type: "pdf" | "excel", download: boolean) =>
    `${apiBaseUrl}/reports/${type}?userId=${userId}&month=${reportMonth.trim()}&download=${download}`;

  const validateReportMonth = () => {
    const monthValue = reportMonth.trim();
    if (!/^\d{4}-\d{2}$/.test(monthValue)) {
      Alert.alert("Invalid month", "Enter the month in YYYY-MM format.");
      return false;
    }
    return true;
  };

  const openPdfPreview = async () => {
    if (!userId) {
      return;
    }

    if (!validateReportMonth()) {
      return;
    }

    const reportUrl = buildReportUrl("pdf", false);
    try {
      if (Platform.OS === "web") {
        window.open(reportUrl, "_blank", "noopener,noreferrer");
        return;
      }

      await WebBrowser.openBrowserAsync(reportUrl, {
        controlsColor: "#1D4ED8",
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        showTitle: true,
      });
    } catch (error) {
      console.error(error);
      Alert.alert("Unable to open PDF", "Please try again");
    }
  };

  const downloadReport = async (type: "pdf" | "excel") => {
    if (!userId) {
      return;
    }

    if (!validateReportMonth()) {
      return;
    }

    const reportUrl = buildReportUrl(type, true);
    try {
      await Linking.openURL(reportUrl);
    } catch (error) {
      console.error(error);
      Alert.alert("Unable to download report", "Please try again");
    }
  };

  const updateSettingField = (field: keyof UserSettings, value: string | boolean) => {
    setSettings((current) => ({
      ...current,
      [field]:
        typeof current[field] === "number"
          ? Number(value)
          : value,
    }));
  };

  const saveSettings = async () => {
    if (!userId) {
      return;
    }

    try {
      const payload = {
        ...settings,
        reminderHour: Number(settings.reminderHour),
        reminderMinute: Number(settings.reminderMinute),
        categoryAlertThreshold: Number(settings.categoryAlertThreshold),
        balanceAlertThreshold: Number(settings.balanceAlertThreshold),
        suspiciousMultiplier: Number(settings.suspiciousMultiplier),
        suspiciousMinAmount: Number(settings.suspiciousMinAmount),
      };
      const res = await api.put(`/users/settings?userId=${userId}`, payload);
      setSettings(res.data);
      setSettingsModalOpen(false);
      showToast("Settings saved", "Reminder and alert preferences updated.", "info");
    } catch (error) {
      console.error(error);
      Alert.alert("Unable to save settings", "Please check the values and try again.");
    }
  };

  const evaluateExpenseAlerts = (savedTransaction: Transaction, updatedTransactions: Transaction[]) => {
    const nextCategorySpent = updatedTransactions
      .filter(
        (transaction) =>
          transaction.type === "expense" &&
          transaction.category === savedTransaction.category &&
          isSameMonth(transaction.date, today)
      )
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    const categoryBudget = savedTransaction.category ? budgetLookup[savedTransaction.category] || 0 : 0;
    if (savedTransaction.category && categoryBudget > 0 && nextCategorySpent > categoryBudget) {
      showToast("Budget exceeded", `Budget exceeded for ${savedTransaction.category}. Spent Rs. ${nextCategorySpent.toFixed(0)} of Rs. ${categoryBudget.toFixed(0)}.`, "danger");
      return;
    }
    const nextTodayExpense = updatedTransactions.filter((transaction) => transaction.type === "expense" && isSameDay(transaction.date, today)).reduce((sum, transaction) => sum + transaction.amount, 0);
    if (averageDailyExpense > 0 && nextTodayExpense > averageDailyExpense * 1.5 && nextTodayExpense >= 1000) {
      showToast("Expense unusually high", `Today's expenses reached Rs. ${nextTodayExpense.toFixed(0)}, which is higher than your usual daily spending.`, "warning");
    }
  };

  const addExpense = async () => {
    if (!amount || !userId) return;
    const parsedAmount = parseFloat(amount);
    const finalCategory = customCategory.trim() || category;
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Invalid amount", "Enter a valid expense amount.");
      return;
    }
    if (!finalCategory) {
      Alert.alert("Category required", "Select or enter an expense category.");
      return;
    }
    try {
      const res = await api.post(`/transactions?userId=${userId}`, { amount: parsedAmount, category: finalCategory, date: expenseDate, description, type: "expense" });
      const updatedTransactions = [res.data, ...transactions];
      setTransactions(updatedTransactions);
      evaluateExpenseAlerts(res.data, updatedTransactions);
      setExpenseModal(false);
      setAmount("");
      setCategory("Housing");
      setCustomCategory("");
      setDescription("");
      setExpenseDate(new Date());
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to add expense");
    }
  };

  const addIncome = async () => {
    if (!incomeAmount || !userId) return;
    const parsedAmount = parseFloat(incomeAmount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Invalid amount", "Enter a valid income amount.");
      return;
    }
    try {
      const res = await api.post(`/transactions?userId=${userId}`, { amount: parsedAmount, date: incomeDate, description: incomeDescription, source: incomeSource, type: "income" });
      setTransactions((current) => [res.data, ...current]);
      setIncomeModal(false);
      setIncomeAmount("");
      setIncomeSource("Salary");
      setIncomeDescription("");
      setIncomeDate(new Date());
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to add income");
    }
  };

  const toastToneStyles = toastMessage?.tone === "danger" ? styles.toastDanger : toastMessage?.tone === "warning" ? styles.toastWarning : styles.toastInfo;

  return (
    <View style={styles.screen}>
      {toastMessage ? (
        <View style={[styles.toast, toastToneStyles]}>
          <Ionicons name="warning-outline" size={20} color={toastMessage.tone === "danger" ? "#B91C1C" : toastMessage.tone === "warning" ? "#B45309" : "#1D4ED8"} />
          <View style={styles.toastTextWrap}>
            <Text style={styles.toastTitle}>{toastMessage.title}</Text>
            <Text style={styles.toastMessage}>{toastMessage.message}</Text>
          </View>
        </View>
      ) : null}
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.profileButton} onPress={() => setDrawerOpen(true)}>
            <View style={styles.profileIconWrap}>
              <Ionicons name="person" size={22} color="#1D4ED8" />
            </View>
          </TouchableOpacity>
          <View style={styles.headerTextWrap}>
            <Text style={styles.greeting}>Expense Tracker</Text>
            <Text style={styles.headerTitle}>Your finance snapshot</Text>
          </View>
        </View>
        <View style={styles.topButtons}>
          <TouchableOpacity style={styles.expenseBtn} onPress={() => setExpenseModal(true)}><Text style={styles.btnText}>+ Expense</Text></TouchableOpacity>
          <TouchableOpacity style={styles.incomeBtn} onPress={() => setIncomeModal(true)}><Text style={styles.btnText}>+ Income</Text></TouchableOpacity>
        </View>
        <View style={styles.cardRow}>
          <View style={[styles.card, styles.cardBlue]}><Text style={styles.cardText}>Today Expense</Text><Text style={styles.cardAmount}>Rs. {todayExpense.toFixed(0)}</Text></View>
          <View style={[styles.card, styles.cardCoral]}><Text style={styles.cardText}>Total Expense</Text><Text style={styles.cardAmount}>Rs. {totalExpense.toFixed(0)}</Text></View>
        </View>
        <View style={styles.cardRow}>
          <View style={[styles.card, styles.cardGreen]}><Text style={styles.cardText}>Balance</Text><Text style={styles.cardAmount}>Rs. {balance.toFixed(0)}</Text></View>
          <View style={[styles.card, styles.cardAmber]}><Text style={styles.cardText}>Total Income</Text><Text style={styles.cardAmount}>Rs. {totalIncome.toFixed(0)}</Text></View>
        </View>
        <View style={styles.carryForwardBanner}>
          <Ionicons name="swap-horizontal-outline" size={18} color="#166534" />
          <Text style={styles.carryForwardText}>
            Rs. {carryForwardBalance.toFixed(0)} from previous months is included in this month&apos;s balance.
          </Text>
        </View>
        {exceededBudgets.length > 0 ? (
          <View style={styles.alertPanel}>
            <Text style={styles.alertPanelTitle}>Budget Alerts</Text>
            {exceededBudgets.map((item) => (
              <Text key={item.category} style={styles.alertText}>
                {item.category} budget exceeded. Spent Rs. {item.spent.toFixed(0)} against budget Rs. {item.budget.toFixed(0)}.
              </Text>
            ))}
          </View>
        ) : null}
        <Text style={styles.chartTitle}>Expense Distribution</Text>
        <PieChart data={chartData} width={screenWidth - 20} height={220} accessor="amount" backgroundColor="transparent" paddingLeft="15" absolute chartConfig={chartConfig} />
        <View style={styles.pieLegendCard}>
          {pieLegendData.map((item) => (
            <View key={item.name} style={styles.pieLegendRow}>
              <View style={styles.pieLegendLeft}>
                <View style={[styles.pieLegendDot, { backgroundColor: item.color }]} />
                <Text style={styles.pieLegendName}>{item.name}</Text>
              </View>
              <Text style={styles.pieLegendValue}>{item.percentage.toFixed(1)}%</Text>
            </View>
          ))}
        </View>
        <View style={styles.chartSectionCard}>
          <Text style={styles.chartTitle}>Today&apos;s Expense Categories</Text>
          <BarChart data={{ labels: expenseCategories, datasets: [{ data: todayCategoryData }] }} width={screenWidth - 56} height={250} yAxisLabel="Rs. " fromZero showValuesOnTopOfBars withInnerLines verticalLabelRotation={22} chartConfig={chartConfig} style={styles.chart} />
        </View>
        <View style={styles.chartSectionCard}>
          <Text style={styles.chartTitle}>Weekly Expense Trend</Text>
          <BarChart data={{ labels: weeklyLabels, datasets: [{ data: weeklyData }] }} width={screenWidth - 56} height={240} yAxisLabel="Rs. " fromZero showValuesOnTopOfBars withInnerLines chartConfig={chartConfig} style={styles.chart} />
        </View>
        <View style={styles.chartSectionCard}>
          <Text style={styles.chartTitle}>Current Month Spending Trend</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <BarChart
              data={{ labels: currentMonthDayLabels, datasets: [{ data: currentMonthDailyData }] }}
              width={currentMonthChartWidth}
              height={240}
              yAxisLabel="Rs. "
              fromZero
              showValuesOnTopOfBars
              withInnerLines
              verticalLabelRotation={0}
              chartConfig={chartConfig}
              style={styles.chart}
            />
          </ScrollView>
        </View>
        <View style={styles.chartSectionCard}>
          <Text style={styles.chartTitle}>Monthly Expense Trend</Text>
          <BarChart data={{ labels: monthlyLabels, datasets: [{ data: monthlyData }] }} width={screenWidth - 56} height={240} yAxisLabel="Rs. " fromZero showValuesOnTopOfBars withInnerLines chartConfig={chartConfig} style={styles.chart} />
        </View>
        <Modal visible={drawerOpen} transparent animationType="slide">
          <View style={styles.drawerContainer}>
            <TouchableOpacity style={styles.drawerBackdrop} onPress={() => setDrawerOpen(false)} />
            <View style={styles.drawer}>
              <View style={styles.drawerTopRow}>
                <Ionicons name="person-circle" size={82} color="#2563EB" />
                <TouchableOpacity onPress={() => setDrawerOpen(false)}>
                  <Ionicons name="close" size={24} color="#475569" />
                </TouchableOpacity>
              </View>
              <Text style={styles.username}>{username}</Text>

              <TouchableOpacity
                style={styles.docsButton}
                onPress={() => {
                  setDrawerOpen(false);
                  setReportModalOpen(true);
                }}
              >
                <Ionicons name="document-text-outline" size={18} color="#1D4ED8" />
                <Text style={styles.docsButtonText}>Expense Docs</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.docsButton}
                onPress={() => {
                  setDrawerOpen(false);
                  setSettingsModalOpen(true);
                }}
              >
                <Ionicons name="settings-outline" size={18} color="#1D4ED8" />
                <Text style={styles.docsButtonText}>Settings</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logoutBtn}
                onPress={async () => {
                  await AsyncStorage.removeItem("user");
                  router.replace("/");
                }}
              >
                <Text style={styles.drawerButtonText}>Logout</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        <Modal visible={reportModalOpen} transparent animationType="slide">
          <View style={styles.modal}>
            <View style={styles.modalCard}>
              <View style={styles.docsHeaderRow}>
                <TouchableOpacity style={styles.docsBackButton} onPress={() => setReportModalOpen(false)}>
                  <Ionicons name="arrow-back" size={18} color="#334155" />
                  <Text style={styles.docsBackText}>Back</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.modalTitle}>Expense Docs</Text>
              <Text style={styles.modalSubtitle}>
                Enter a month in `YYYY-MM` format to preview the PDF report or download PDF and Excel files.
              </Text>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Report Month</Text>
                <TextInput
                  placeholder="2026-03"
                  value={reportMonth}
                  onChangeText={setReportMonth}
                  style={styles.input}
                  autoCapitalize="none"
                />
              </View>
              <View style={styles.docsGrid}>
                <TouchableOpacity style={[styles.docsActionButton, styles.docsViewButton]} onPress={() => void openPdfPreview()}>
                  <Text style={styles.docsActionText}>View PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.docsActionButton, styles.docsDownloadButton]} onPress={() => void downloadReport("pdf")}>
                  <Text style={styles.docsDownloadText}>Download PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.docsActionButton, styles.docsDownloadButton]} onPress={() => void downloadReport("excel")}>
                  <Text style={styles.docsDownloadText}>Download Excel</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={[styles.cancelBtn, styles.neutralBtn]} onPress={() => setReportModalOpen(false)}>
                <Text style={styles.neutralBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
        <Modal visible={settingsModalOpen} transparent animationType="slide">
          <View style={styles.modal}>
            <View style={styles.modalCard}>
              <View style={styles.docsHeaderRow}>
                <TouchableOpacity style={styles.docsBackButton} onPress={() => setSettingsModalOpen(false)}>
                  <Ionicons name="arrow-back" size={18} color="#334155" />
                  <Text style={styles.docsBackText}>Back</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.modalTitle}>Settings</Text>
              <Text style={styles.modalSubtitle}>
                Adjust reminder timing, alert thresholds, timezone, and preferred currency.
              </Text>

              <ScrollView showsVerticalScrollIndicator={false} style={styles.settingsScroll}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Currency</Text>
                  <TextInput value={settings.currency} onChangeText={(value) => updateSettingField("currency", value)} style={styles.input} autoCapitalize="characters" />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Timezone</Text>
                  <TextInput value={settings.timezone} onChangeText={(value) => updateSettingField("timezone", value)} style={styles.input} autoCapitalize="none" />
                </View>

                <View style={styles.toggleRow}>
                  <Text style={styles.inputLabel}>Expense reminder</Text>
                  <TouchableOpacity
                    style={[styles.togglePill, settings.reminderEnabled && styles.togglePillActive]}
                    onPress={() => updateSettingField("reminderEnabled", !settings.reminderEnabled)}
                  >
                    <Text style={[styles.toggleText, settings.reminderEnabled && styles.toggleTextActive]}>
                      {settings.reminderEnabled ? "Enabled" : "Disabled"}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.dualInputRow}>
                  <View style={styles.dualInputItem}>
                    <Text style={styles.inputLabel}>Reminder Hour</Text>
                    <TextInput value={String(settings.reminderHour)} onChangeText={(value) => updateSettingField("reminderHour", value)} style={styles.input} keyboardType="number-pad" />
                  </View>
                  <View style={styles.dualInputItem}>
                    <Text style={styles.inputLabel}>Reminder Minute</Text>
                    <TextInput value={String(settings.reminderMinute)} onChangeText={(value) => updateSettingField("reminderMinute", value)} style={styles.input} keyboardType="number-pad" />
                  </View>
                </View>

                <View style={styles.dualInputRow}>
                  <View style={styles.dualInputItem}>
                    <Text style={styles.inputLabel}>Category Alert %</Text>
                    <TextInput value={String(settings.categoryAlertThreshold)} onChangeText={(value) => updateSettingField("categoryAlertThreshold", value)} style={styles.input} keyboardType="decimal-pad" />
                  </View>
                  <View style={styles.dualInputItem}>
                    <Text style={styles.inputLabel}>Balance Alert %</Text>
                    <TextInput value={String(settings.balanceAlertThreshold)} onChangeText={(value) => updateSettingField("balanceAlertThreshold", value)} style={styles.input} keyboardType="decimal-pad" />
                  </View>
                </View>

                <View style={styles.dualInputRow}>
                  <View style={styles.dualInputItem}>
                    <Text style={styles.inputLabel}>Suspicious Multiplier</Text>
                    <TextInput value={String(settings.suspiciousMultiplier)} onChangeText={(value) => updateSettingField("suspiciousMultiplier", value)} style={styles.input} keyboardType="decimal-pad" />
                  </View>
                  <View style={styles.dualInputItem}>
                    <Text style={styles.inputLabel}>Suspicious Minimum</Text>
                    <TextInput value={String(settings.suspiciousMinAmount)} onChangeText={(value) => updateSettingField("suspiciousMinAmount", value)} style={styles.input} keyboardType="decimal-pad" />
                  </View>
                </View>
              </ScrollView>

              <View style={styles.actionRow}>
                <TouchableOpacity style={[styles.cancelBtn, styles.neutralBtn]} onPress={() => setSettingsModalOpen(false)}>
                  <Text style={styles.neutralBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.saveBtn, styles.docsDownloadButton]} onPress={() => void saveSettings()}>
                  <Text style={styles.docsDownloadText}>Save Settings</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
        <Modal visible={expenseModal} transparent animationType="slide"><View style={styles.modal}><View style={styles.modalCard}><Text style={styles.modalTitle}>Add Expense</Text><View style={styles.inputGroup}><Text style={styles.inputLabel}>Amount</Text><TextInput placeholder="Enter amount" keyboardType="numeric" value={amount} onChangeText={setAmount} style={[styles.input, styles.expenseInput]} /></View><View style={styles.inputGroup}><Text style={styles.inputLabel}>Category</Text><RNPickerSelect onValueChange={(value) => setCategory(value || "Housing")} items={expenseCategories.map((item) => ({ label: item === "Saving" ? "Saving / Investment" : item, value: item }))} style={{ inputIOS: [styles.input, styles.expenseInput, styles.pickerInput], inputAndroid: [styles.input, styles.expenseInput, styles.pickerInput] }} placeholder={{ label: "Select Category", value: null }} value={category} /></View><View style={styles.inputGroup}><Text style={styles.inputLabel}>Or Add New Category</Text><TextInput placeholder="Enter custom category name" value={customCategory} onChangeText={setCustomCategory} style={[styles.input, styles.expenseInput]} /></View><View style={styles.inputGroup}><Text style={styles.inputLabel}>Expense Date</Text><TouchableOpacity style={[styles.dateField, styles.expenseInput]} onPress={() => setActiveDatePicker("expense")}><Ionicons name="calendar-outline" size={18} color="#DC2626" /><Text style={styles.dateFieldText}>{formatDisplayDate(expenseDate)}</Text></TouchableOpacity><TouchableOpacity style={styles.todayButton} onPress={() => setTodayDate("expense")}><Text style={styles.todayButtonText}>Today</Text></TouchableOpacity>{activeDatePicker === "expense" ? <DateTimePicker value={expenseDate} mode="date" display={Platform.OS === "ios" ? "spinner" : "default"} onChange={(event, selectedDate) => handleDateChange("expense", event, selectedDate)} /> : null}</View><View style={styles.inputGroup}><Text style={styles.inputLabel}>Notes</Text><TextInput placeholder="Optional description" value={description} onChangeText={setDescription} style={[styles.input, styles.expenseInput, styles.notesInput]} multiline textAlignVertical="top" /></View><View style={styles.actionRow}><TouchableOpacity style={[styles.cancelBtn, styles.neutralBtn]} onPress={() => { setExpenseModal(false); setActiveDatePicker(null); setCustomCategory(""); }}><Text style={styles.neutralBtnText}>Cancel</Text></TouchableOpacity><TouchableOpacity style={[styles.saveBtn, styles.expenseBtnStrong]} onPress={addExpense}><Text style={styles.drawerButtonText}>Save Expense</Text></TouchableOpacity></View></View></View></Modal>
        <Modal visible={incomeModal} transparent animationType="slide"><View style={styles.modal}><View style={styles.modalCard}><Text style={styles.modalTitle}>Add Income</Text><View style={styles.inputGroup}><Text style={styles.inputLabel}>Amount</Text><TextInput placeholder="Enter amount" keyboardType="numeric" value={incomeAmount} onChangeText={setIncomeAmount} style={[styles.input, styles.incomeInput]} /></View><View style={styles.inputGroup}><Text style={styles.inputLabel}>Income Source</Text><RNPickerSelect onValueChange={(value) => setIncomeSource(value || "Salary")} items={incomeSources.map((source) => ({ label: source, value: source }))} style={{ inputIOS: [styles.input, styles.incomeInput, styles.pickerInput], inputAndroid: [styles.input, styles.incomeInput, styles.pickerInput] }} placeholder={{ label: "Select income source", value: null }} value={incomeSource} /></View><View style={styles.inputGroup}><Text style={styles.inputLabel}>Income Date</Text><TouchableOpacity style={[styles.dateField, styles.incomeInput]} onPress={() => setActiveDatePicker("income")}><Ionicons name="calendar-outline" size={18} color="#16A34A" /><Text style={styles.dateFieldText}>{formatDisplayDate(incomeDate)}</Text></TouchableOpacity><TouchableOpacity style={styles.todayButton} onPress={() => setTodayDate("income")}><Text style={styles.todayButtonText}>Today</Text></TouchableOpacity>{activeDatePicker === "income" ? <DateTimePicker value={incomeDate} mode="date" display={Platform.OS === "ios" ? "spinner" : "default"} onChange={(event, selectedDate) => handleDateChange("income", event, selectedDate)} /> : null}</View><View style={styles.inputGroup}><Text style={styles.inputLabel}>Notes</Text><TextInput placeholder="Optional description" value={incomeDescription} onChangeText={setIncomeDescription} style={[styles.input, styles.incomeInput, styles.notesInput]} multiline textAlignVertical="top" /></View><View style={styles.actionRow}><TouchableOpacity style={[styles.cancelBtn, styles.neutralBtn]} onPress={() => { setIncomeModal(false); setActiveDatePicker(null); }}><Text style={styles.neutralBtnText}>Cancel</Text></TouchableOpacity><TouchableOpacity style={[styles.saveBtn, styles.incomeBtnStrong]} onPress={addIncome}><Text style={styles.drawerButtonText}>Save Income</Text></TouchableOpacity></View></View></View></Modal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#EEF4FF" },
  container: { flex: 1, backgroundColor: "#EEF4FF" },
  content: { paddingTop: 12, paddingBottom: 40 },
  toast: { borderRadius: 18, flexDirection: "row", marginHorizontal: 16, marginTop: 14, paddingHorizontal: 14, paddingVertical: 12, zIndex: 20 },
  toastDanger: { backgroundColor: "#FEF2F2", borderColor: "#FECACA", borderWidth: 1 },
  toastWarning: { backgroundColor: "#FFF7ED", borderColor: "#FED7AA", borderWidth: 1 },
  toastInfo: { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE", borderWidth: 1 },
  toastTextWrap: { flex: 1, marginLeft: 10 },
  toastTitle: { color: "#0F172A", fontSize: 14, fontWeight: "800", marginBottom: 2 },
  toastMessage: { color: "#475569", fontSize: 13, lineHeight: 18 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingTop: 20 },
  greeting: { fontSize: 28, fontWeight: "800", color: "#0F172A" },
  headerTitle: { fontSize: 14, fontWeight: "600", color: "#64748B", marginTop: 4 },
  profileButton: { marginRight: 12, padding: 4 },
  profileIconWrap: { width: 52, height: 52, borderRadius: 18, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#BFDBFE", alignItems: "center", justifyContent: "center" },
  headerTextWrap: { flex: 1, justifyContent: "center" },
  topButtons: { flexDirection: "row", gap: 12, paddingHorizontal: 20, marginTop: 20 },
  expenseBtn: { flex: 1, backgroundColor: "#DC2626", paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  incomeBtn: { flex: 1, backgroundColor: "#16A34A", paddingVertical: 14, borderRadius: 12, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "bold" },
  cardRow: { flexDirection: "row", gap: 12, paddingHorizontal: 20, marginTop: 16 },
  card: { flex: 1, borderRadius: 22, padding: 16, minHeight: 110 },
  cardBlue: { backgroundColor: "#2563EB" },
  cardCoral: { backgroundColor: "#DC2626" },
  cardGreen: { backgroundColor: "#16A34A" },
  cardAmber: { backgroundColor: "#D97706" },
  cardText: { color: "rgba(255,255,255,0.8)", fontSize: 14, fontWeight: "600" },
  cardAmount: { color: "#FFFFFF", fontSize: 23, fontWeight: "800", marginTop: 10 },
  carryForwardBanner: { flexDirection: "row", alignItems: "flex-start", backgroundColor: "#ECFDF3", borderColor: "#BBF7D0", borderWidth: 1, borderRadius: 18, marginHorizontal: 20, marginTop: 16, paddingHorizontal: 14, paddingVertical: 12 },
  carryForwardText: { flex: 1, marginLeft: 10, color: "#166534", fontSize: 13, lineHeight: 19, fontWeight: "700" },
  alertPanel: { backgroundColor: "#FFF1F2", borderColor: "#FECACA", borderRadius: 22, borderWidth: 1, marginHorizontal: 20, marginTop: 18, padding: 16 },
  alertPanelTitle: { color: "#991B1B", fontSize: 16, fontWeight: "800", marginBottom: 8 },
  alertText: { color: "#B91C1C", fontSize: 13, lineHeight: 19, marginTop: 6 },
  chartTitle: { fontSize: 18, fontWeight: "bold", color: "#1F2937", marginHorizontal: 20, marginTop: 20 },
  pieLegendCard: { backgroundColor: "#FFFFFF", marginHorizontal: 20, marginTop: 12, borderRadius: 20, padding: 16 },
  pieLegendRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  pieLegendLeft: { flexDirection: "row", alignItems: "center", flex: 1, marginRight: 12 },
  pieLegendDot: { width: 12, height: 12, borderRadius: 999, marginRight: 10 },
  pieLegendName: { color: "#334155", fontSize: 14, fontWeight: "700" },
  pieLegendValue: { color: "#0F172A", fontSize: 14, fontWeight: "800" },
  chartSectionCard: { backgroundColor: "#FFFFFF", marginHorizontal: 20, marginTop: 20, borderRadius: 24, paddingTop: 18, paddingHorizontal: 12, paddingBottom: 8 },
  chart: { marginVertical: 6, borderRadius: 18, alignSelf: "center" },
  drawerContainer: { flex: 1, flexDirection: "row", backgroundColor: "rgba(15, 23, 42, 0.28)" },
  drawerBackdrop: { flex: 1 },
  drawer: { width: 280, backgroundColor: "#fff", paddingHorizontal: 20, paddingVertical: 28 },
  drawerTopRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  username: { fontSize: 22, fontWeight: "bold", color: "#111827", marginTop: 12, marginBottom: 20 },
  logoutBtn: { backgroundColor: "#2563EB", paddingVertical: 12, paddingHorizontal: 24, borderRadius: 10 },
  docsButton: { flexDirection: "row", alignItems: "center", backgroundColor: "#EFF6FF", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14, marginBottom: 14 },
  docsButtonText: { marginLeft: 10, color: "#1D4ED8", fontWeight: "800" },
  drawerButtonText: { color: "#fff", fontWeight: "bold" },
  closeText: { marginTop: 20, color: "#374151" },
  modal: { flex: 1, justifyContent: "center", backgroundColor: "rgba(15, 23, 42, 0.45)", padding: 20 },
  modalCard: { backgroundColor: "#fff", borderRadius: 18, padding: 20 },
  docsHeaderRow: { marginBottom: 8 },
  docsBackButton: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", backgroundColor: "#F8FAFC", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  docsBackText: { marginLeft: 6, color: "#334155", fontWeight: "700" },
  modalTitle: { fontSize: 22, fontWeight: "bold", color: "#111827", marginBottom: 16 },
  modalSubtitle: { fontSize: 13, lineHeight: 19, color: "#64748B" },
  input: { borderWidth: 1, borderColor: "#D1D5DB", padding: 12, borderRadius: 10, marginBottom: 12, color: "#111827", backgroundColor: "#fff" },
  dateField: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 14, marginBottom: 10 },
  dateFieldText: { marginLeft: 10, color: "#111827", fontSize: 15, fontWeight: "600" },
  inputGroup: { marginBottom: 14 },
  inputLabel: { fontSize: 14, fontWeight: "700", color: "#334155", marginBottom: 8 },
  actionRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  docsGrid: { gap: 12, marginTop: 12, marginBottom: 14 },
  docsActionButton: { borderRadius: 14, paddingVertical: 13, alignItems: "center" },
  docsViewButton: { backgroundColor: "#EFF6FF" },
  docsDownloadButton: { backgroundColor: "#DBEAFE" },
  docsActionText: { color: "#1D4ED8", fontWeight: "800" },
  docsDownloadText: { color: "#1E3A8A", fontWeight: "800" },
  settingsScroll: { maxHeight: 380, marginTop: 12, marginBottom: 8 },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  togglePill: { backgroundColor: "#E2E8F0", borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10 },
  togglePillActive: { backgroundColor: "#DBEAFE" },
  toggleText: { color: "#334155", fontWeight: "700" },
  toggleTextActive: { color: "#1D4ED8" },
  dualInputRow: { flexDirection: "row", gap: 12 },
  dualInputItem: { flex: 1 },
  saveBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: "center" },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: "center" },
  neutralBtn: { backgroundColor: "#F1F5F9" },
  neutralBtnText: { color: "#334155", fontWeight: "700" },
  todayButton: { alignSelf: "flex-start", backgroundColor: "#E2E8F0", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 10 },
  todayButtonText: { color: "#334155", fontWeight: "700", fontSize: 12 },
  expenseBtnStrong: { backgroundColor: "#DC2626" },
  incomeBtnStrong: { backgroundColor: "#16A34A" },
  expenseInput: { borderColor: "#FECACA", backgroundColor: "#FFFBFB" },
  incomeInput: { borderColor: "#BBF7D0", backgroundColor: "#F8FFFB" },
  pickerInput: { color: "#111827", paddingRight: 40 },
  notesInput: { minHeight: 92, paddingTop: 12 },
});

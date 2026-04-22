import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import api from "../../services/api";

type Budget = {
  amount: number;
  category: string;
};

type Transaction = {
  amount: number;
  category?: string;
  date?: string;
  type: "income" | "expense";
};

const defaultCategories = ["Housing", "Food", "Healthcare", "Transportation", "Entertainment", "Shopping", "Saving"];

export default function ExploreBudgetScreen() {
  const [userId, setUserId] = useState<number | null>(null);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [budgetValue, setBudgetValue] = useState("");
  const [isBudgetModalVisible, setIsBudgetModalVisible] = useState(false);
  const today = new Date();

  useEffect(() => {
    const loadUser = async () => {
      const user = await AsyncStorage.getItem("user");
      if (!user) {
        return;
      }

      const parsed = JSON.parse(user);
      setUserId(Number(parsed.id));
    };

    void loadUser();
  }, []);

  useEffect(() => {
    if (!userId) {
      return;
    }

    const loadBudgetData = async () => {
      try {
        const [budgetRes, transactionRes] = await Promise.all([
          api.get(`/budgets?userId=${userId}`),
          api.get(`/transactions?userId=${userId}`),
        ]);

        setBudgets(budgetRes.data);
        setTransactions(transactionRes.data);
      } catch (error) {
        console.error(error);
        Alert.alert("Error", "Failed to load budget details");
      }
    };

    void loadBudgetData();
  }, [userId]);

  const isSameMonth = (value?: string, date?: Date) => {
    if (!value || !date) {
      return false;
    }

    const transactionDate = new Date(value);
    return (
      transactionDate.getMonth() === date.getMonth() &&
      transactionDate.getFullYear() === date.getFullYear()
    );
  };

  const budgetLookup = budgets.reduce<Record<string, number>>((map, budget) => {
    map[budget.category] = budget.amount;
    return map;
  }, {});

  const categories = Array.from(
    new Set([
      ...defaultCategories,
      ...budgets.map((budget) => budget.category),
      ...transactions
        .filter((transaction) => transaction.type === "expense" && transaction.category)
        .map((transaction) => transaction.category as string),
    ])
  ).filter(Boolean);

  const spentByCategory = categories.reduce<Record<string, number>>((map, category) => {
    map[category] = transactions
      .filter(
        (transaction) =>
          transaction.type === "expense" &&
          transaction.category === category &&
          isSameMonth(transaction.date, today)
      )
      .reduce((sum, transaction) => sum + transaction.amount, 0);
    return map;
  }, {});

  const activeMonthLabel = today.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const openBudgetModal = (category: string) => {
    setSelectedCategory(category);
    setBudgetValue(budgetLookup[category] ? String(budgetLookup[category]) : "");
    setIsBudgetModalVisible(true);
  };

  const saveBudget = async () => {
    if (!userId || !selectedCategory) {
      return;
    }

    const trimmedValue = budgetValue.trim();
    const parsedValue = trimmedValue ? parseFloat(trimmedValue) : 0;

    if (trimmedValue && (Number.isNaN(parsedValue) || parsedValue < 0)) {
      Alert.alert("Invalid budget", "Enter a valid positive budget amount.");
      return;
    }

    try {
      const res = await api.post(`/budgets/bulk?userId=${userId}`, [
        {
          amount: parsedValue,
          category: selectedCategory,
        },
      ]);

      setBudgets(res.data);
      setIsBudgetModalVisible(false);
      setSelectedCategory(null);
      setBudgetValue("");
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to save budget");
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heroCard}>
          <View style={styles.heroIcon}>
            <Ionicons name="wallet-outline" size={28} color="#1D4ED8" />
          </View>
          <Text style={styles.heroTitle}>Budget Settings</Text>
          <Text style={styles.heroSubtitle}>
            Set a monthly budget for each expense category. Spent amounts reset automatically for {activeMonthLabel}.
          </Text>
        </View>

        {categories.map((category) => {
          const spent = spentByCategory[category] || 0;
          const budget = budgetLookup[category] || 0;
          const exceeded = budget > 0 && spent > budget;

          return (
            <View key={category} style={styles.categoryCard}>
              <View style={styles.categoryHeader}>
                <View>
                  <Text style={styles.categoryTitle}>{category}</Text>
                  <Text style={styles.categoryMeta}>
                    {budget > 0 ? `Budget Rs. ${budget.toFixed(0)}` : "No budget set"}
                  </Text>
                </View>

                <TouchableOpacity style={styles.setBudgetButton} onPress={() => openBudgetModal(category)}>
                  <Text style={styles.setBudgetButtonText}>Set Budget</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.spentText}>Spent this month: Rs. {spent.toFixed(0)}</Text>

              <View style={styles.statusPillWrap}>
                <View style={[styles.statusPill, exceeded ? styles.statusDanger : styles.statusSafe]}>
                  <Text style={[styles.statusPillText, exceeded ? styles.statusDangerText : styles.statusSafeText]}>
                    {budget <= 0
                      ? "Budget not added"
                      : exceeded
                        ? `Exceeded by Rs. ${(spent - budget).toFixed(0)}`
                        : `Remaining Rs. ${(budget - spent).toFixed(0)}`}
                  </Text>
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>

      <Modal
        transparent
        animationType="fade"
        visible={isBudgetModalVisible}
        onRequestClose={() => setIsBudgetModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Set Budget</Text>
            <Text style={styles.modalSubtitle}>
              {selectedCategory ? `Enter a budget for ${selectedCategory}. Leave blank to remove it.` : ""}
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Budget Amount</Text>
              <TextInput
                placeholder="Enter budget amount"
                keyboardType="numeric"
                value={budgetValue}
                onChangeText={setBudgetValue}
                style={styles.input}
              />
            </View>

            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[styles.actionButton, styles.cancelButton]}
                onPress={() => setIsBudgetModalVisible(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity style={[styles.actionButton, styles.saveButton]} onPress={saveBudget}>
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#EEF4FF",
  },
  content: {
    padding: 20,
    paddingBottom: 36,
  },
  heroCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 22,
    marginTop: 10,
    marginBottom: 18,
  },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
  },
  heroSubtitle: {
    marginTop: 8,
    color: "#64748B",
    fontSize: 14,
    lineHeight: 21,
  },
  categoryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
  },
  categoryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  categoryMeta: {
    marginTop: 4,
    color: "#64748B",
    fontSize: 13,
  },
  setBudgetButton: {
    backgroundColor: "#DBEAFE",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  setBudgetButtonText: {
    color: "#1D4ED8",
    fontWeight: "800",
    fontSize: 12,
  },
  spentText: {
    marginTop: 14,
    color: "#334155",
    fontSize: 14,
    fontWeight: "600",
  },
  statusPillWrap: {
    marginTop: 12,
  },
  statusPill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusSafe: {
    backgroundColor: "#ECFDF3",
  },
  statusDanger: {
    backgroundColor: "#FEF2F2",
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: "800",
  },
  statusSafeText: {
    color: "#15803D",
  },
  statusDangerText: {
    color: "#B91C1C",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 22,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
  },
  modalSubtitle: {
    marginTop: 8,
    color: "#64748B",
    fontSize: 14,
    lineHeight: 20,
  },
  inputGroup: {
    marginTop: 18,
  },
  inputLabel: {
    marginBottom: 8,
    color: "#334155",
    fontSize: 14,
    fontWeight: "700",
  },
  input: {
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: "#F8FBFF",
    color: "#0F172A",
  },
  actionRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 22,
  },
  actionButton: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#F1F5F9",
  },
  cancelButtonText: {
    color: "#334155",
    fontWeight: "800",
  },
  saveButton: {
    backgroundColor: "#2563EB",
  },
  saveButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
});

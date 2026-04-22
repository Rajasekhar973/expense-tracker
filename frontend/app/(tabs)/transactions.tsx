import AsyncStorage from "@react-native-async-storage/async-storage";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import api from "../../services/api";

type Transaction = {
  amount: number;
  category?: string;
  date?: string;
  description?: string;
  id?: number;
  source?: string;
  type: "income" | "expense";
};

type FilterType = "all" | "income" | "expense";

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [userId, setUserId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<FilterType>("all");
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editCategoryOrSource, setEditCategoryOrSource] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDate, setEditDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isEditModalVisible, setIsEditModalVisible] = useState(false);

  const loadTransactions = useCallback(async (activeUserId: number) => {
    try {
      const res = await api.get(`/transactions?userId=${activeUserId}`);
      setTransactions(res.data);
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Failed to load transactions");
    }
  }, []);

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

    void loadTransactions(userId);
  }, [loadTransactions, userId]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        return;
      }

      void loadTransactions(userId);
    }, [loadTransactions, userId])
  );

  const filteredTransactions = transactions.filter((item) => {
    const normalizedSearch = search.trim().toLowerCase();

    if (filterType !== "all" && item.type !== filterType) {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    const haystack = [
      item.category,
      item.source,
      item.description,
      item.amount?.toString(),
      item.date,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalizedSearch);
  });

  const openEditModal = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
    setEditAmount(String(transaction.amount));
    setEditCategoryOrSource(transaction.type === "expense" ? transaction.category || "" : transaction.source || "");
    setEditDescription(transaction.description || "");
    setEditDate(transaction.date ? new Date(transaction.date) : new Date());
    setIsEditModalVisible(true);
  };

  const closeEditModal = () => {
    setSelectedTransaction(null);
    setEditAmount("");
    setEditCategoryOrSource("");
    setEditDescription("");
    setEditDate(new Date());
    setShowDatePicker(false);
    setIsEditModalVisible(false);
  };

  const handleDateChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }

    if (selectedDate) {
      setEditDate(selectedDate);
    }
  };

  const saveTransaction = async () => {
    if (!userId || !selectedTransaction?.id) {
      return;
    }

    const parsedAmount = parseFloat(editAmount);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      Alert.alert("Invalid amount", "Enter a valid amount.");
      return;
    }

    if (!editCategoryOrSource.trim()) {
      Alert.alert("Missing detail", selectedTransaction.type === "expense" ? "Enter a category." : "Enter an income source.");
      return;
    }

    try {
      const payload = {
        amount: parsedAmount,
        category: selectedTransaction.type === "expense" ? editCategoryOrSource.trim() : null,
        source: selectedTransaction.type === "income" ? editCategoryOrSource.trim() : null,
        description: editDescription.trim(),
        date: editDate,
        type: selectedTransaction.type,
      };
      const res = await api.put(`/transactions/${selectedTransaction.id}?userId=${userId}`, payload);
      setTransactions((current) =>
        current.map((item) => (item.id === selectedTransaction.id ? res.data : item))
      );
      closeEditModal();
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Failed to update transaction");
    }
  };

  const deleteTransaction = async (transaction: Transaction) => {
    if (!userId || !transaction.id) {
      return;
    }

    Alert.alert(
      "Delete transaction",
      "This will permanently remove the selected transaction.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await api.delete(`/transactions/${transaction.id}?userId=${userId}`);
              setTransactions((current) => current.filter((item) => item.id !== transaction.id));
            } catch (error) {
              console.error(error);
              Alert.alert("Error", "Failed to delete transaction");
            }
          },
        },
      ]
    );
  };

  const renderFilterChip = (value: FilterType, label: string, isLast = false) => (
    <TouchableOpacity
      key={value}
      style={[
        styles.filterChip,
        isLast && styles.filterChipLast,
        filterType === value && styles.filterChipActive,
      ]}
      onPress={() => setFilterType(value)}
    >
      <Text style={[styles.filterChipText, filterType === value && styles.filterChipTextActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  const renderItem = ({ item }: { item: Transaction }) => {
    const isIncome = item.type === "income";
    const formattedDate = item.date
      ? new Date(item.date).toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "No date";

    return (
      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <View style={styles.cardTextBlock}>
            <Text style={styles.title}>{isIncome ? item.source : item.category}</Text>
            <Text style={styles.desc}>{item.description || "No notes added"}</Text>
            <Text style={styles.dateText}>{formattedDate}</Text>
          </View>

          <Text style={[styles.amount, { color: isIncome ? "#16A34A" : "#DC2626" }]}>
            {isIncome ? "+" : "-"} Rs. {item.amount.toFixed(0)}
          </Text>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity style={styles.actionButton} onPress={() => openEditModal(item)}>
            <Ionicons name="create-outline" size={15} color="#1D4ED8" />
            <Text style={styles.editText}>Edit</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionButton, styles.deleteButton]} onPress={() => deleteTransaction(item)}>
            <Ionicons name="trash-outline" size={15} color="#B91C1C" />
            <Text style={styles.deleteText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Transactions</Text>
      <Text style={styles.subHeader}>
        Search, filter, edit, or delete your full transaction history. Latest entries appear first.
      </Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Search by category, source, note, or amount"
        value={search}
        onChangeText={setSearch}
      />

      <View style={styles.filterRow}>
        {renderFilterChip("all", "All")}
        {renderFilterChip("expense", "Expenses")}
        {renderFilterChip("income", "Income", true)}
      </View>

      <FlatList
        data={filteredTransactions}
        keyExtractor={(item, index) =>
          item.id?.toString() || `${item.type}-${item.category || item.source || "item"}-${item.date || index}`
        }
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No transactions found</Text>
            <Text style={styles.emptyText}>Try changing the filters or search text.</Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />

      <Modal visible={isEditModalVisible} transparent animationType="slide" onRequestClose={closeEditModal}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Transaction</Text>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Amount</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={editAmount}
                onChangeText={setEditAmount}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>
                {selectedTransaction?.type === "expense" ? "Category" : "Income Source"}
              </Text>
              <TextInput
                style={styles.input}
                value={editCategoryOrSource}
                onChangeText={setEditCategoryOrSource}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.notesInput]}
                value={editDescription}
                onChangeText={setEditDescription}
                multiline
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Date</Text>
              <TouchableOpacity style={styles.dateField} onPress={() => setShowDatePicker(true)}>
                <Ionicons name="calendar-outline" size={18} color="#1D4ED8" />
                <Text style={styles.dateFieldText}>
                  {editDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                </Text>
              </TouchableOpacity>
              {showDatePicker ? (
                <DateTimePicker
                  value={editDate}
                  mode="date"
                  display={Platform.OS === "ios" ? "spinner" : "default"}
                  onChange={handleDateChange}
                />
              ) : null}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={closeEditModal}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalButton, styles.saveButton]} onPress={saveTransaction}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    paddingTop: 32,
    backgroundColor: "#EEF4FF",
  },
  header: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 8,
  },
  subHeader: {
    color: "#64748B",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  searchInput: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
  },
  filterChip: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#D6E4FF",
    marginRight: 10,
    alignItems: "center",
  },
  filterChipLast: {
    marginRight: 0,
  },
  filterChipActive: {
    backgroundColor: "#DBEAFE",
    borderColor: "#93C5FD",
  },
  filterChipText: {
    color: "#334155",
    fontWeight: "700",
  },
  filterChipTextActive: {
    color: "#1D4ED8",
  },
  card: {
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 18,
    marginBottom: 12,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 3,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  cardTextBlock: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontWeight: "800",
    fontSize: 16,
    color: "#0F172A",
  },
  desc: {
    color: "#64748B",
    marginTop: 4,
  },
  dateText: {
    color: "#64748B",
    fontSize: 12,
    marginTop: 8,
    fontWeight: "600",
  },
  amount: {
    fontWeight: "800",
    fontSize: 16,
  },
  cardActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  deleteButton: {
    backgroundColor: "#FEF2F2",
  },
  editText: {
    marginLeft: 6,
    color: "#1D4ED8",
    fontWeight: "700",
  },
  deleteText: {
    marginLeft: 6,
    color: "#B91C1C",
    fontWeight: "700",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 50,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  emptyText: {
    marginTop: 8,
    color: "#64748B",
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
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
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
  notesInput: {
    minHeight: 90,
    textAlignVertical: "top",
  },
  dateField: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: "#F8FBFF",
  },
  dateFieldText: {
    marginLeft: 10,
    color: "#0F172A",
    fontWeight: "600",
  },
  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
    alignItems: "center",
    borderRadius: 16,
    paddingVertical: 14,
  },
  cancelButton: {
    backgroundColor: "#F1F5F9",
  },
  saveButton: {
    backgroundColor: "#2563EB",
  },
  cancelText: {
    color: "#334155",
    fontWeight: "800",
  },
  saveText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
});

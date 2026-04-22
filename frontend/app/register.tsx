import { Ionicons } from "@expo/vector-icons";
import { isAxiosError } from "axios";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import api from "../services/api";

export default function Register() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const registerUser = async () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName || !trimmedEmail || !password || !confirm) {
      Alert.alert("Missing details", "Please fill in all the fields.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Weak password", "Password should be at least 6 characters long.");
      return;
    }

    if (password !== confirm) {
      Alert.alert("Passwords do not match");
      return;
    }

    try {
      setIsSubmitting(true);
      await api.post("/auth/register", {
        name: trimmedName,
        email: trimmedEmail,
        password,
      });

      Alert.alert(
        "Success",
        "Your registration is successful. A welcome email has been sent if mail is configured. Please login now."
      );
      router.replace("/login");
    } catch (error: unknown) {
      if (isAxiosError(error)) {
        const errorMessage =
          typeof error.response?.data === "string"
            ? error.response.data
            : "Please try again";
        Alert.alert("Registration failed", errorMessage);
      } else {
        Alert.alert("Registration failed", "Please try again");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}
    >
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity style={styles.backRow} onPress={() => router.replace("/")}>
          <Ionicons name="arrow-back" size={18} color="#3F3B13" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.heroBlock}>
          <View style={styles.heroIcon}>
            <Ionicons name="person-add-outline" size={24} color="#A16207" />
          </View>
          <Text style={styles.eyebrow}>Expense Tracker</Text>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>
            Set up your profile and start managing expenses, income, and insights in one place.
          </Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.cardTitle}>Get started</Text>
          <Text style={styles.cardSubtitle}>A few details and you are ready to go.</Text>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              placeholder="Enter your name"
              placeholderTextColor="#A1A1AA"
              style={styles.input}
              value={name}
              onChangeText={setName}
            />
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              placeholder="you@example.com"
              placeholderTextColor="#A1A1AA"
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              placeholder="Create a password"
              placeholderTextColor="#A1A1AA"
              secureTextEntry
              style={styles.input}
              value={password}
              onChangeText={setPassword}
            />
          </View>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Confirm Password</Text>
            <TextInput
              placeholder="Re-enter password"
              placeholderTextColor="#A1A1AA"
              secureTextEntry
              style={styles.input}
              value={confirm}
              onChangeText={setConfirm}
            />
          </View>

          <TouchableOpacity
            style={[styles.primaryButton, isSubmitting && styles.primaryButtonDisabled]}
            onPress={registerUser}
            disabled={isSubmitting}
          >
            <View style={styles.primaryButtonContent}>
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={styles.buttonSpinner} />
              ) : null}
              <Text style={styles.primaryButtonText}>
                {isSubmitting ? "Creating Account..." : "Create Account"}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.helperBox}>
            <Ionicons name="sparkles-outline" size={18} color="#B45309" />
            <Text style={styles.helperText}>
              Use a password you can remember easily and keep your email active for future access.
            </Text>
          </View>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already have an account?</Text>
          <Text style={styles.footerLink} onPress={() => router.push("/login")}>
            Login now
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFF8E8",
  },
  topGlow: {
    position: "absolute",
    top: -90,
    left: -50,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "#FDE68A",
    opacity: 0.55,
  },
  bottomGlow: {
    position: "absolute",
    bottom: -120,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "#FED7AA",
    opacity: 0.7,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 32,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.84)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    marginBottom: 26,
  },
  backText: {
    marginLeft: 6,
    color: "#3F3B13",
    fontWeight: "600",
  },
  heroBlock: {
    marginBottom: 22,
  },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
    shadowColor: "#B45309",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 5,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: "#B45309",
    marginBottom: 8,
  },
  title: {
    fontSize: 34,
    fontWeight: "800",
    color: "#292524",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: "#57534E",
    marginTop: 10,
    maxWidth: 330,
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 22,
    shadowColor: "#44403C",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 8,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#292524",
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#78716C",
    marginTop: 6,
    marginBottom: 20,
  },
  fieldBlock: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#44403C",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#F5D0A9",
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 14,
    backgroundColor: "#FFFDF8",
    color: "#111827",
    fontSize: 15,
  },
  primaryButton: {
    backgroundColor: "#D97706",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 6,
    shadowColor: "#B45309",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 4,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 16,
  },
  primaryButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonSpinner: {
    marginRight: 8,
  },
  helperBox: {
    marginTop: 16,
    backgroundColor: "#FFF7ED",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  helperText: {
    flex: 1,
    marginLeft: 10,
    color: "#57534E",
    lineHeight: 20,
    fontSize: 13,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 22,
  },
  footerText: {
    color: "#57534E",
    fontSize: 14,
  },
  footerLink: {
    marginLeft: 6,
    color: "#B45309",
    fontSize: 14,
    fontWeight: "700",
  },
});

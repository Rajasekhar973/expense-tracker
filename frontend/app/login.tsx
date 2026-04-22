import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { isAxiosError } from "axios";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import api, { apiBaseUrl } from "../services/api";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isResetModalVisible, setIsResetModalVisible] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const normalizeEmail = (value: string) => value.trim().toLowerCase();

  const showApiError = (title: string, error: unknown, fallback: string) => {
    if (isAxiosError(error)) {
      if (!error.response) {
        console.error(`Network request failed for ${apiBaseUrl}`, error.message);
        Alert.alert(
          title,
          `Could not reach the server at ${apiBaseUrl}. Make sure the backend is running and reachable from this device.`
        );
        return;
      }

      const message = typeof error.response?.data === "string" ? error.response.data : fallback;
      console.error(error.response?.data || error.message);
      Alert.alert(title, message);
      return;
    }

    if (error instanceof Error) {
      console.error(error.message);
      Alert.alert(title, error.message);
      return;
    }

    console.error(error);
    Alert.alert(title, fallback);
  };

  const handleLogin = async () => {
    try {
      const res = await api.post("/auth/login", {
        email: normalizeEmail(email),
        password,
      });
      const user = res.data;

      await AsyncStorage.setItem(
        "user",
        JSON.stringify({
          id: user.id,
          email: user.email,
          name: user.name,
        })
      );

      router.replace("/(tabs)/home");
    } catch (error: unknown) {
      showApiError("Login failed", error, "Check your email/password");
    }
  };

  const sendForgotPasswordOtp = async (candidateEmail?: string) => {
    const normalizedEmail = normalizeEmail(candidateEmail ?? forgotEmail);

    if (!normalizedEmail) {
      Alert.alert("Email required", "Enter your registered email address to receive the OTP.");
      return false;
    }

    try {
      setIsSendingOtp(true);
      await api.post("/auth/forgot-password", { email: normalizedEmail });
      setForgotEmail(normalizedEmail);
      Alert.alert("OTP sent", "We sent a password reset OTP to your email.");
      return true;
    } catch (error: unknown) {
      showApiError("Unable to send OTP", error, "Please try again");
      return false;
    } finally {
      setIsSendingOtp(false);
    }
  };

  const openForgotPasswordModal = async () => {
    const normalizedEmail = normalizeEmail(email);
    setForgotEmail(normalizedEmail);
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setIsResetModalVisible(true);

    if (normalizedEmail) {
      await sendForgotPasswordOtp(normalizedEmail);
    }
  };

  const handleResetPassword = async () => {
    const normalizedEmail = normalizeEmail(forgotEmail);

    if (!normalizedEmail || !otp.trim() || !newPassword || !confirmPassword) {
      Alert.alert("Missing details", "Fill in email, OTP, password, and confirm password.");
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert("Weak password", "Password should be at least 6 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert("Passwords do not match");
      return;
    }

    try {
      setIsResettingPassword(true);
      await api.post("/auth/reset-password", {
        email: normalizedEmail,
        otp: otp.trim(),
        password: newPassword,
        confirmPassword,
      });

      setPassword("");
      setForgotEmail(normalizedEmail);
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setIsResetModalVisible(false);

      Alert.alert("Password updated", "Your password has been reset. Please login now.");
      router.replace("/login");
    } catch (error: unknown) {
      showApiError("Reset failed", error, "Please try again");
    } finally {
      setIsResettingPassword(false);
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
          <Ionicons name="arrow-back" size={18} color="#334155" />
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.heroBlock}>
          <View style={styles.heroIcon}>
            <Ionicons name="lock-closed-outline" size={24} color="#1D4ED8" />
          </View>
          <Text style={styles.eyebrow}>Expense Tracker</Text>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>
            Log in to continue tracking your income, expenses, and spending patterns.
          </Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.cardTitle}>Sign in</Text>
          <Text style={styles.cardSubtitle}>Use your registered email and password.</Text>

          <View style={styles.fieldBlock}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              placeholder="you@example.com"
              placeholderTextColor="#94A3B8"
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
              placeholder="Enter your password"
              placeholderTextColor="#94A3B8"
              secureTextEntry
              style={styles.input}
              value={password}
              onChangeText={setPassword}
            />
          </View>

          <TouchableOpacity style={styles.forgotLinkRow} onPress={openForgotPasswordModal}>
            <Text style={styles.forgotLink}>Forgot password?</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.primaryButton} onPress={handleLogin}>
            <Text style={styles.primaryButtonText}>Login</Text>
          </TouchableOpacity>

          <View style={styles.helperBox}>
            <Ionicons name="shield-checkmark-outline" size={18} color="#2563EB" />
            <Text style={styles.helperText}>
              Your account details stay available on this device after login.
            </Text>
          </View>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>New here?</Text>
          <Text style={styles.footerLink} onPress={() => router.push("/register")}>
            Create an account
          </Text>
        </View>
      </ScrollView>

      <Modal
        transparent
        animationType="fade"
        visible={isResetModalVisible}
        onRequestClose={() => setIsResetModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Reset password</Text>
                <Text style={styles.modalSubtitle}>
                  Enter the OTP from your email and choose a new password.
                </Text>
              </View>

              <TouchableOpacity onPress={() => setIsResetModalVisible(false)}>
                <Ionicons name="close" size={22} color="#475569" />
              </TouchableOpacity>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                placeholder="you@example.com"
                placeholderTextColor="#94A3B8"
                style={styles.input}
                keyboardType="email-address"
                autoCapitalize="none"
                value={forgotEmail}
                onChangeText={setForgotEmail}
              />
            </View>

            <TouchableOpacity
              style={[styles.secondaryButton, isSendingOtp && styles.secondaryButtonDisabled]}
              onPress={() => void sendForgotPasswordOtp()}
              disabled={isSendingOtp}
            >
              <View style={styles.secondaryButtonContent}>
                {isSendingOtp ? (
                  <ActivityIndicator size="small" color="#2563EB" style={styles.buttonSpinner} />
                ) : null}
                <Text style={styles.secondaryButtonText}>
                  {isSendingOtp ? "Sending OTP..." : "Send OTP"}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>OTP</Text>
              <TextInput
                placeholder="Enter the 6-digit OTP"
                placeholderTextColor="#94A3B8"
                style={styles.input}
                keyboardType="number-pad"
                value={otp}
                onChangeText={setOtp}
              />
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>New Password</Text>
              <TextInput
                placeholder="Create a new password"
                placeholderTextColor="#94A3B8"
                secureTextEntry
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
              />
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Confirm Password</Text>
              <TextInput
                placeholder="Confirm your new password"
                placeholderTextColor="#94A3B8"
                secureTextEntry
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryButton, isResettingPassword && styles.primaryButtonDisabled]}
              onPress={handleResetPassword}
              disabled={isResettingPassword}
            >
              <View style={styles.primaryButtonContent}>
                {isResettingPassword ? (
                  <ActivityIndicator size="small" color="#FFFFFF" style={styles.buttonSpinner} />
                ) : null}
                <Text style={styles.primaryButtonText}>
                  {isResettingPassword ? "Updating..." : "Reset Password"}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#EDF5FF",
  },
  topGlow: {
    position: "absolute",
    top: -90,
    right: -40,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: "#BFDBFE",
    opacity: 0.55,
  },
  bottomGlow: {
    position: "absolute",
    bottom: -120,
    left: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: "#DBEAFE",
    opacity: 0.8,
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
    backgroundColor: "rgba(255,255,255,0.85)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    marginBottom: 26,
  },
  backText: {
    marginLeft: 6,
    color: "#334155",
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
    shadowColor: "#1D4ED8",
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
    color: "#2563EB",
    marginBottom: 8,
  },
  title: {
    fontSize: 34,
    fontWeight: "800",
    color: "#0F172A",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: "#475569",
    marginTop: 10,
    maxWidth: 320,
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 22,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 8,
  },
  cardTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
  },
  cardSubtitle: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 6,
    marginBottom: 20,
  },
  fieldBlock: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#D6E4FF",
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 14,
    backgroundColor: "#F8FBFF",
    color: "#111827",
    fontSize: 15,
  },
  forgotLinkRow: {
    alignSelf: "flex-end",
    marginBottom: 12,
  },
  forgotLink: {
    color: "#2563EB",
    fontSize: 13,
    fontWeight: "700",
  },
  primaryButton: {
    backgroundColor: "#2563EB",
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 6,
    shadowColor: "#2563EB",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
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
  secondaryButton: {
    borderWidth: 1,
    borderColor: "#BFDBFE",
    backgroundColor: "#EFF6FF",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    marginBottom: 16,
  },
  secondaryButtonDisabled: {
    opacity: 0.7,
  },
  secondaryButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    color: "#2563EB",
    fontWeight: "800",
    fontSize: 15,
  },
  buttonSpinner: {
    marginRight: 8,
  },
  helperBox: {
    marginTop: 16,
    backgroundColor: "#EFF6FF",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  helperText: {
    flex: 1,
    marginLeft: 10,
    color: "#334155",
    lineHeight: 20,
    fontSize: 13,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 22,
  },
  footerText: {
    color: "#475569",
    fontSize: 14,
  },
  footerLink: {
    marginLeft: 6,
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "700",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.4)",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 22,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
  },
  modalSubtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: "#64748B",
    marginTop: 6,
    maxWidth: 260,
  },
});

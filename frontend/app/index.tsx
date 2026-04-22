import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text, 
  TouchableOpacity,
  View,
} from "react-native";

const pillars = [
  { icon: "wallet-outline" as const, title: "Income", accent: "#16A34A", note: "Salary, freelance, bonus" },
  { icon: "card-outline" as const, title: "Expenses", accent: "#DC2626", note: "Bills, food, travel, shopping" },
  { icon: "pie-chart-outline" as const, title: "Insights", accent: "#2563EB", note: "Charts, trends, balance" },
];

const quickCards = [
  { icon: "analytics", title: "Dashboard", tag: "Live overview" },
  { icon: "payments", title: "Transactions", tag: "Track money flow" },
  { icon: "account-balance-wallet", title: "Balance", tag: "See what remains" },
  { icon: "category", title: "Categories", tag: "Understand spending" },
];

const flow = [
  { step: "01", title: "Sign up", icon: "person-add-alt-1" },
  { step: "02", title: "Add entries", icon: "note-add" },
  { step: "03", title: "Watch charts", icon: "insert-chart-outlined" },
  { step: "04", title: "Improve habits", icon: "trending-up" },
];

export default function ProfilePage() {
  const router = useRouter();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const riseAnim = useRef(new Animated.Value(26)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 700,
        useNativeDriver: true,
      }),
      Animated.timing(riseAnim, {
        toValue: 0,
        duration: 700,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, riseAnim]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.topGlow} />
      <View style={styles.bottomGlow} />

      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>Expense Tracker</Text>
          <Text style={styles.brandSub}>Simple. Visual. Useful.</Text>
        </View>

        <View style={styles.authButtons}>
          <TouchableOpacity style={styles.loginBtn} onPress={() => router.push("/login")}>
            <Text style={styles.loginText}>Login</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.signupBtn} onPress={() => router.push("/register")}>
            <Text style={styles.signupText}>Signup</Text>
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View
        style={[
          styles.heroCard,
          { opacity: fadeAnim, transform: [{ translateY: riseAnim }] },
        ]}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.heroBadge}>
            <Ionicons name="sparkles-outline" size={16} color="#0F766E" />
            <Text style={styles.heroBadgeText}>Smart Money Manager</Text>
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusText}>Mobile First</Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>Know your money at a glance</Text>

        <View style={styles.heroPreview}>
          <View style={styles.phoneMock}>
            <View style={styles.phoneTopBar}>
              <Text style={styles.phoneTopText}>Hi User</Text>
              <View style={styles.avatarDot} />
            </View>

            <View style={styles.phoneCards}>
              <View style={[styles.previewCard, styles.previewGreen]}>
                <Text style={styles.previewLabel}>Income</Text>
                <Text style={styles.previewValue}>Rs. 24,500</Text>
              </View>
              <View style={[styles.previewCard, styles.previewRed]}>
                <Text style={styles.previewLabel}>Expense</Text>
                <Text style={styles.previewValue}>Rs. 9,240</Text>
              </View>
            </View>

            <View style={styles.chartMock}>
              <View style={[styles.bar, { height: 28 }]} />
              <View style={[styles.bar, { height: 52 }]} />
              <View style={[styles.bar, { height: 38 }]} />
              <View style={[styles.bar, { height: 66 }]} />
              <View style={[styles.bar, { height: 44 }]} />
            </View>
          </View>

          <View style={styles.heroSide}>
            {pillars.map((item) => (
              <View key={item.title} style={styles.pillarCard}>
                <View style={[styles.pillarIcon, { backgroundColor: item.accent }]}>
                  <Ionicons name={item.icon} size={18} color="#FFFFFF" />
                </View>
                <View style={styles.pillarBody}>
                  <Text style={styles.pillarTitle}>{item.title}</Text>
                  <Text style={styles.pillarNote}>{item.note}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </Animated.View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>What You See Inside</Text>
        <View style={styles.grid}>
          {quickCards.map((item) => (
            <View key={item.title} style={styles.gridCard}>
              <View style={styles.gridIcon}>
                <MaterialIcons name={item.icon} size={22} color="#1D4ED8" />
              </View>
              <Text style={styles.gridTitle}>{item.title}</Text>
              <Text style={styles.gridTag}>{item.tag}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>How The App Feels</Text>
        <View style={styles.featureStrip}>
          <View style={styles.featureBubble}>
            <Ionicons name="flash-outline" size={18} color="#D97706" />
            <Text style={styles.featureBubbleText}>Quick entry</Text>
          </View>
          <View style={styles.featureBubble}>
            <Ionicons name="color-palette-outline" size={18} color="#0F766E" />
            <Text style={styles.featureBubbleText}>Clean UI</Text>
          </View>
          <View style={styles.featureBubble}>
            <Ionicons name="phone-portrait-outline" size={18} color="#2563EB" />
            <Text style={styles.featureBubbleText}>Mobile friendly</Text>
          </View>
          <View style={styles.featureBubble}>
            <Ionicons name="stats-chart-outline" size={18} color="#7C3AED" />
            <Text style={styles.featureBubbleText}>Visual insights</Text>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>User Journey</Text>
        {flow.map((item) => (
          <View key={item.step} style={styles.flowCard}>
            <View style={styles.flowStep}>
              <Text style={styles.flowStepText}>{item.step}</Text>
            </View>
            <MaterialIcons name={item.icon} size={22} color="#0F766E" />
            <Text style={styles.flowTitle}>{item.title}</Text>
          </View>
        ))}
      </View>

      <View style={styles.ctaCard}>
        <View style={styles.ctaIcon}>
          <Ionicons name="rocket-outline" size={22} color="#FFFFFF" />
        </View>
        <Text style={styles.ctaTitle}>Start exploring</Text>
        <View style={styles.ctaActions}>
          <TouchableOpacity style={styles.ctaPrimary} onPress={() => router.push("/register")}>
            <Text style={styles.ctaPrimaryText}>Create Account</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.ctaSecondary} onPress={() => router.push("/login")}>
            <Text style={styles.ctaSecondaryText}>Login</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F5FBFA",
  },
  content: {
    paddingTop: 28,
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  topGlow: {
    position: "absolute",
    top: -110,
    right: -60,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: "#99F6E4",
    opacity: 0.4,
  },
  bottomGlow: {
    position: "absolute",
    bottom: -130,
    left: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "#BFDBFE",
    opacity: 0.35,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 22,
  },
  brand: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0F172A",
  },
  brandSub: {
    marginTop: 4,
    fontSize: 13,
    color: "#64748B",
  },
  authButtons: {
    flexDirection: "row",
    gap: 10,
  },
  loginBtn: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#CFFAFE",
  },
  signupBtn: {
    backgroundColor: "#0F766E",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
  },
  loginText: {
    color: "#0F172A",
    fontWeight: "700",
  },
  signupText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  heroCard: {
    backgroundColor: "#0F172A",
    borderRadius: 30,
    padding: 22,
    marginBottom: 22,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.16,
    shadowRadius: 26,
    elevation: 8,
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  heroBadgeText: {
    marginLeft: 6,
    color: "#CCFBF1",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  statusPill: {
    backgroundColor: "#134E4A",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
  },
  statusText: {
    color: "#CCFBF1",
    fontSize: 12,
    fontWeight: "700",
  },
  heroTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 18,
  },
  heroPreview: {
    flexDirection: "row",
    gap: 14,
  },
  phoneMock: {
    flex: 1.1,
    backgroundColor: "#F8FAFC",
    borderRadius: 24,
    padding: 14,
  },
  phoneTopBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  phoneTopText: {
    color: "#0F172A",
    fontWeight: "800",
    fontSize: 16,
  },
  avatarDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#0F766E",
  },
  phoneCards: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  previewCard: {
    flex: 1,
    borderRadius: 18,
    padding: 10,
  },
  previewGreen: {
    backgroundColor: "#DCFCE7",
  },
  previewRed: {
    backgroundColor: "#FEE2E2",
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  previewValue: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "800",
    color: "#0F172A",
  },
  chartMock: {
    height: 90,
    backgroundColor: "#E2E8F0",
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  bar: {
    width: 12,
    borderRadius: 999,
    backgroundColor: "#2563EB",
  },
  heroSide: {
    flex: 0.95,
    gap: 10,
  },
  pillarCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 12,
  },
  pillarIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  pillarBody: {
    flex: 1,
  },
  pillarTitle: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  pillarNote: {
    marginTop: 4,
    color: "#CBD5E1",
    fontSize: 12,
    lineHeight: 16,
  },
  section: {
    marginBottom: 22,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  gridCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 4,
  },
  gridIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#DBEAFE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  gridTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  gridTag: {
    marginTop: 6,
    fontSize: 13,
    color: "#64748B",
  },
  featureStrip: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  featureBubble: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  featureBubbleText: {
    marginLeft: 8,
    color: "#334155",
    fontWeight: "700",
  },
  flowCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 18,
    elevation: 4,
  },
  flowStep: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#CCFBF1",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  flowStepText: {
    color: "#0F766E",
    fontWeight: "800",
  },
  flowTitle: {
    marginLeft: 12,
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
  },
  ctaCard: {
    backgroundColor: "#0F766E",
    borderRadius: 28,
    padding: 22,
    alignItems: "center",
  },
  ctaIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  ctaTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  ctaActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 18,
    width: "100%",
  },
  ctaPrimary: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
  },
  ctaSecondary: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  ctaPrimaryText: {
    color: "#0F766E",
    fontWeight: "800",
  },
  ctaSecondaryText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
});

import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { CATEGORIES, CATEGORY_ICON, RecurringRule, catColor, money } from "./shared";

export default function BudgetPanel({
  budget,
  limits,
  rollover,
  recurring,
  onSave,
  onDeleteRecurring,
}: {
  budget: number;
  limits: Record<string, number>;
  rollover: boolean;
  recurring: RecurringRule[];
  onSave: (value: number, limits: Record<string, number>, rollover: boolean) => void;
  onDeleteRecurring: (id: string) => void;
}) {
  const [value, setValue] = useState(String(budget));
  const [next, setNext] = useState(limits);
  const [roll, setRoll] = useState(rollover);
  return (
    <View>
      <Text style={styles.panelIntro}>Set a monthly plan that feels realistic.</Text>
      <Text style={styles.inputLabel}>MONTHLY BUDGET</Text>
      <View style={styles.moneyInput}>
        <Text style={styles.currency}>$</Text>
        <TextInput
          testID="budget-input"
          value={value}
          onChangeText={setValue}
          keyboardType="decimal-pad"
          style={styles.moneyText}
        />
      </View>

      <View style={styles.rolloverRow}>
        <View style={styles.rolloverIcon}>
          <Ionicons name="arrow-redo-outline" size={20} color="#2D6A4F" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.rolloverTitle}>Budget rollover</Text>
          <Text style={styles.rolloverHint}>Carry last month’s leftover (or overspend) into this month</Text>
        </View>
        <Switch
          testID="rollover-switch"
          value={roll}
          onValueChange={setRoll}
          trackColor={{ false: "#D8E6DC", true: "#52B788" }}
          thumbColor="#FFFFFF"
        />
      </View>

      <Text style={[styles.inputLabel, { marginTop: 24 }]}>
        CATEGORY LIMITS <Text style={styles.optional}>OPTIONAL</Text>
      </Text>
      {CATEGORIES.map((category) => (
        <View key={category} style={styles.limitRow}>
          <Text style={styles.limitName}>{category}</Text>
          <View style={styles.limitInput}>
            <Text style={styles.currency}>$</Text>
            <TextInput
              testID={`limit-${category}`}
              placeholder="No limit"
              placeholderTextColor="#9BAEA1"
              value={next[category] ? String(next[category]) : ""}
              onChangeText={(v) => setNext({ ...next, [category]: Number(v) || 0 })}
              keyboardType="decimal-pad"
              style={styles.limitField}
            />
          </View>
        </View>
      ))}

      {recurring.length > 0 && (
        <>
          <Text style={[styles.inputLabel, { marginTop: 24 }]}>RECURRING EXPENSES</Text>
          {recurring.map((rule) => (
            <View key={rule.id} testID={`recurring-${rule.id}`} style={styles.recurringRow}>
              <View style={[styles.recurringIcon, { backgroundColor: `${catColor(rule.category)}22` }]}>
                <Ionicons name={CATEGORY_ICON[rule.category] ?? "wallet-outline"} size={18} color={catColor(rule.category)} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.recurringName}>{rule.note || rule.category}</Text>
                <Text style={styles.recurringHint}>
                  {money(rule.amount)} · day {rule.dayOfMonth} each month
                </Text>
              </View>
              <Pressable
                testID={`stop-recurring-${rule.id}`}
                onPress={() => onDeleteRecurring(rule.id)}
                style={styles.stopButton}
              >
                <Ionicons name="close" size={18} color="#D05D46" />
              </Pressable>
            </View>
          ))}
          <Text style={styles.recurringNote}>Stopping a recurring expense keeps past entries.</Text>
        </>
      )}

      <Pressable
        testID="save-budget-button"
        onPress={() => onSave(Number(value) || 0, next, roll)}
        style={styles.primaryButton}
      >
        <Text style={styles.primaryText}>Save budget</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panelIntro: { color: "#526E5D", fontSize: 15, marginBottom: 20 },
  inputLabel: { color: "#526E5D", fontSize: 11, letterSpacing: 1.2, fontWeight: "700", marginTop: 14, marginBottom: 8 },
  optional: { color: "#95D5B2", fontSize: 10 },
  moneyInput: { flexDirection: "row", alignItems: "center", backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 16, height: 60, paddingHorizontal: 17 },
  currency: { color: "#2D6A4F", fontSize: 22, fontWeight: "700" },
  moneyText: { flex: 1, color: "#1B2A22", fontSize: 29, fontWeight: "700", paddingLeft: 8 },
  rolloverRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 16, padding: 14, marginTop: 18 },
  rolloverIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: "#EAF4EE", alignItems: "center", justifyContent: "center" },
  rolloverTitle: { color: "#1B2A22", fontSize: 15, fontWeight: "600" },
  rolloverHint: { color: "#6E8577", fontSize: 12, marginTop: 2, paddingRight: 6 },
  limitRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 9 },
  limitName: { color: "#1B2A22", fontSize: 15, fontWeight: "500" },
  limitInput: { width: 120, height: 44, borderRadius: 12, borderColor: "#D8E6DC", borderWidth: 1, backgroundColor: "#FFFFFF", flexDirection: "row", alignItems: "center", paddingHorizontal: 9 },
  limitField: { flex: 1, color: "#1B2A22", fontSize: 15, paddingLeft: 4 },
  recurringRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#FFFFFF", borderColor: "#D8E6DC", borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 8 },
  recurringIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  recurringName: { color: "#1B2A22", fontSize: 14, fontWeight: "600" },
  recurringHint: { color: "#6E8577", fontSize: 12, marginTop: 2 },
  stopButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: "#FCE8E4", alignItems: "center", justifyContent: "center" },
  recurringNote: { color: "#9BAEA1", fontSize: 12, marginTop: 2 },
  primaryButton: { height: 54, borderRadius: 17, alignItems: "center", justifyContent: "center", backgroundColor: "#2D6A4F", marginTop: 24 },
  primaryText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});

// app/new-store.tsx
import { router } from "expo-router";
import { useState } from "react";
import { Button, ScrollView, Text, TextInput, View } from "react-native";
import { useStores } from "../lib/stores";
import { supabase } from "../lib/supabase";

const input = { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 12 };

export default function NewStore() {
  const { ownedBusinesses, reload, select } = useStores();
  const [businessId, setBusinessId] = useState(ownedBusinesses[0]?.id);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [taxRate, setTaxRate] = useState("0");
  const [footer, setFooter] = useState("Thank you!");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    const rate = taxRate.trim();
    if (!businessId) return setError("No business is linked to this account.");
    if (!name.trim()) return setError("Enter a store name.");
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(rate) || Number(rate) > 100)
      return setError("Tax rate must be 0 to 100, with up to 2 decimals.");

    setBusy(true);
    setError(null);
    const { data, error } = await supabase.rpc("create_store", {
      p_business_id: businessId,
      p_name: name,
      p_address: address,
      p_tax_rate_bps: Math.round(Number(rate) * 100),
      p_receipt_footer: footer,
    });
    if (error) {
      setBusy(false);
      return setError(error.message);
    }
    await reload();
    select(data as string);
    router.back();
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
      {ownedBusinesses.length > 1 && (
        <View style={{ gap: 8 }}>
          <Text>Business</Text>
          {ownedBusinesses.map((b) => (
            <Button
              key={b.id}
              title={b.id === businessId ? `${b.name} (selected)` : b.name}
              onPress={() => setBusinessId(b.id)}
            />
          ))}
        </View>
      )}
      <Text>Store name</Text>
      <TextInput style={input} value={name} onChangeText={setName} />
      <Text>Address</Text>
      <TextInput style={input} value={address} onChangeText={setAddress} />
      <Text>Tax rate (%)</Text>
      <TextInput style={input} value={taxRate} onChangeText={setTaxRate} keyboardType="decimal-pad" />
      <Text>Receipt footer</Text>
      <TextInput style={input} value={footer} onChangeText={setFooter} />
      {error && <Text style={{ color: "#b00020" }}>{error}</Text>}
      <Button title={busy ? "Saving..." : "Create store"} onPress={save} disabled={busy} />
    </ScrollView>
  );
}

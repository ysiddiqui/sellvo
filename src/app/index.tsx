// app/index.tsx
import { router } from "expo-router";
import { Button, FlatList, Pressable, Text, View } from "react-native";
import { useAuth } from "../lib/auth";
import { useStores } from "../lib/stores";

export default function Index() {
  const { user, signOut } = useAuth();
  const { businesses, ownedBusinesses, stores, selected, loading, error, reload, select } = useStores();

  return (
    <View style={{ flex: 1, padding: 16, gap: 12 }}>
      <Text>Signed in as {user?.email}</Text>
      <Text style={{ fontSize: 18, fontWeight: "600" }}>
        Current store: {selected?.name ?? "none selected"}
      </Text>
      {error && <Text style={{ color: "#b00020" }}>{error}</Text>}

      <FlatList
        data={stores}
        keyExtractor={(s) => s.id}
        refreshing={loading}
        onRefresh={reload}
        ListEmptyComponent={
          <Text>
            {loading ? "Loading..." : businesses.length ? "No stores yet." : "No business is linked to this account."}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => select(item.id)}
            style={{
              padding: 16,
              marginBottom: 8,
              borderWidth: item.id === selected?.id ? 2 : 1,
              borderColor: item.id === selected?.id ? "#1a73e8" : "#ccc",
              borderRadius: 8,
            }}
          >
            <Text style={{ fontWeight: "600" }}>{item.name}</Text>
            <Text>
              {businesses.find((b) => b.id === item.business_id)?.name}
              {item.address ? ` - ${item.address}` : ""}
            </Text>
          </Pressable>
        )}
      />

      {ownedBusinesses.length > 0 && <Button title="New store" onPress={() => router.push("/new-store")} />}
      <Button title="Sign out" onPress={signOut} />
    </View>
  );
}

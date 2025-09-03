import React from "react";
import { View, Text, FlatList, StyleSheet, TouchableOpacity } from "react-native";
import { useNavigation } from "@react-navigation/native";

export default function OrdersScreen({ route }: any) {
  const { order, name } = route.params;
  const navigation = useNavigation<any>();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>📦 Orders for {name}</Text>

      <FlatList
        data={order.products}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.text}>{item.name}</Text>
            <Text style={styles.text}>${item.price}</Text>
          </View>
        )}
        contentContainerStyle={{ paddingBottom: 80 }} // to avoid button overlap
      />

      <TouchableOpacity style={styles.backButton} onPress={() => navigation.navigate('FaceCapture')}>
        <Text style={styles.backButtonText}>⬅️ Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#203a43" },
  title: { fontSize: 24, fontWeight: "bold", color: "#fff", marginBottom: 20 },
  card: {
    backgroundColor: "#2c5364",
    padding: 15,
    marginVertical: 8,
    borderRadius: 12,
  },
  text: { color: "#fff", fontSize: 16 },
  backButton: {
    position: "absolute",
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: "#4a6572",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
  },
  backButtonText: { color: "#fff", fontSize: 18, fontWeight: "bold" },
});

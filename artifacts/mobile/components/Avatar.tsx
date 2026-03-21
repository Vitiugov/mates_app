import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { BASE_URL } from "@/lib/api";

type Props = {
  url: string | null | undefined;
  name: string;
  size?: number;
};

export function Avatar({ url, name, size = 44 }: Props) {
  const fullUrl = url
    ? url.startsWith("http")
      ? url
      : `${BASE_URL}${url}`
    : null;

  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const bg = stringToColor(name);

  if (fullUrl) {
    return (
      <Image
        source={{ uri: fullUrl }}
        style={[styles.img, { width: size, height: size, borderRadius: size / 2 }]}
      />
    );
  }

  return (
    <View
      style={[
        styles.placeholder,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
      ]}
    >
      <Text style={[styles.initials, { fontSize: size * 0.38 }]}>{initials}</Text>
    </View>
  );
}

function stringToColor(str: string): string {
  const colors = [
    "#4F8EF7", "#F97316", "#8B5CF6", "#10B981",
    "#F59E0B", "#EF4444", "#3B82F6", "#06B6D4",
  ];
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

const styles = StyleSheet.create({
  img: { resizeMode: "cover" },
  placeholder: { alignItems: "center", justifyContent: "center" },
  initials: { color: "#fff", fontFamily: "Inter_600SemiBold" },
});

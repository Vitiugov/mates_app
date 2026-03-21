import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import Colors from "@/constants/colors";

export default function RegisterScreen() {
  const { register, sendCode } = useAuth();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme();
  const C = scheme === "dark" ? Colors.dark : Colors.light;

  const [step, setStep] = useState<"email" | "details">("email");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSendCode = async () => {
    if (!email.trim()) {
      Alert.alert("Ошибка", "Введите email");
      return;
    }
    setLoading(true);
    try {
      await sendCode(email.trim().toLowerCase());
      setStep("details");
    } catch (e: any) {
      Alert.alert("Ошибка", e.message || "Не удалось отправить код");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!username.trim() || !password || !code.trim()) {
      Alert.alert("Ошибка", "Заполните все поля");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Ошибка", "Пароли не совпадают");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Ошибка", "Пароль должен быть не менее 6 символов");
      return;
    }
    setLoading(true);
    try {
      await register(username.trim(), email.trim().toLowerCase(), password, code.trim());
      router.replace("/(tabs)");
    } catch (e: any) {
      Alert.alert("Ошибка регистрации", e.message || "Не удалось зарегистрироваться");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: C.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => (step === "details" ? setStep("email") : router.back())}
            style={[styles.backBtn, { opacity: 1 }]}
          >
            <Feather name="arrow-left" size={22} color={C.tint} />
          </Pressable>

          <View style={styles.header}>
            <View style={[styles.logoBox, { backgroundColor: C.tint }]}>
              <Feather name="user-plus" size={34} color="#fff" />
            </View>
            <Text style={[styles.title, { color: C.text, fontFamily: "Inter_700Bold" }]}>
              {step === "email" ? "Регистрация" : "Детали"}
            </Text>
            <Text style={[styles.subtitle, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
              {step === "email"
                ? "Введите email для получения кода"
                : `Код отправлен на ${email}`}
            </Text>
          </View>

          <View style={styles.form}>
            {step === "email" ? (
              <>
                <View style={[styles.inputContainer, { backgroundColor: C.inputBackground, borderColor: C.border }]}>
                  <Feather name="mail" size={18} color={C.textTertiary} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: C.text, fontFamily: "Inter_400Regular" }]}
                    placeholder="Email"
                    placeholderTextColor={C.textTertiary}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                    returnKeyType="done"
                    onSubmitEditing={handleSendCode}
                  />
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: C.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                  onPress={handleSendCode}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                      Получить код
                    </Text>
                  )}
                </Pressable>
              </>
            ) : (
              <>
                <View style={[styles.inputContainer, { backgroundColor: C.inputBackground, borderColor: C.border }]}>
                  <Feather name="hash" size={18} color={C.textTertiary} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: C.text, fontFamily: "Inter_400Regular" }]}
                    placeholder="Код из письма"
                    placeholderTextColor={C.textTertiary}
                    keyboardType="number-pad"
                    value={code}
                    onChangeText={setCode}
                  />
                </View>
                <View style={[styles.inputContainer, { backgroundColor: C.inputBackground, borderColor: C.border }]}>
                  <Feather name="user" size={18} color={C.textTertiary} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: C.text, fontFamily: "Inter_400Regular" }]}
                    placeholder="Имя пользователя"
                    placeholderTextColor={C.textTertiary}
                    autoCapitalize="none"
                    value={username}
                    onChangeText={setUsername}
                  />
                </View>
                <View style={[styles.inputContainer, { backgroundColor: C.inputBackground, borderColor: C.border }]}>
                  <Feather name="lock" size={18} color={C.textTertiary} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: C.text, fontFamily: "Inter_400Regular" }]}
                    placeholder="Пароль"
                    placeholderTextColor={C.textTertiary}
                    secureTextEntry={!showPass}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <Pressable onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
                    <Feather name={showPass ? "eye-off" : "eye"} size={18} color={C.textTertiary} />
                  </Pressable>
                </View>
                <View style={[styles.inputContainer, { backgroundColor: C.inputBackground, borderColor: C.border }]}>
                  <Feather name="lock" size={18} color={C.textTertiary} style={styles.inputIcon} />
                  <TextInput
                    style={[styles.input, { color: C.text, fontFamily: "Inter_400Regular" }]}
                    placeholder="Повторите пароль"
                    placeholderTextColor={C.textTertiary}
                    secureTextEntry={!showPass}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    returnKeyType="done"
                    onSubmitEditing={handleRegister}
                  />
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: C.tint, opacity: pressed ? 0.85 : 1 },
                  ]}
                  onPress={handleRegister}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                      Создать аккаунт
                    </Text>
                  )}
                </Pressable>
              </>
            )}
          </View>

          <View style={styles.footer}>
            <Text style={[styles.footerText, { color: C.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Уже есть аккаунт?
            </Text>
            <Pressable onPress={() => router.back()}>
              <Text style={[styles.linkText, { color: C.tint, fontFamily: "Inter_600SemiBold" }]}>
                {" "}Войти
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 16, justifyContent: "space-between", minHeight: "100%" },
  backBtn: { alignSelf: "flex-start", padding: 8, marginLeft: -8, marginBottom: 8 },
  header: { alignItems: "center", gap: 10, marginBottom: 32 },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: { fontSize: 28 },
  subtitle: { fontSize: 15, textAlign: "center" },
  form: { gap: 14 },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 54,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 16 },
  eyeBtn: { padding: 4 },
  primaryBtn: {
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#fff", fontSize: 17 },
  footer: { flexDirection: "row", justifyContent: "center", paddingTop: 24 },
  footerText: { fontSize: 15 },
  linkText: { fontSize: 15 },
});

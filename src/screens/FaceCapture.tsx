import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useRoute } from "@react-navigation/native";
import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { Camera, useCameraDevice, useCameraPermission } from "react-native-vision-camera";
import RNFS from "react-native-fs";
import { baseUrl } from "../utils/constant";

export default function FaceCapture() {
  const navigation = useNavigation<any>();

  const device = useCameraDevice("front");
  const { hasPermission, requestPermission } = useCameraPermission();

  const cameraRef = useRef<Camera | null>(null);

  const [showCamera, setShowCamera] = useState(false);
  const [registerLoader, setRegisterLoader] = useState(false);
  const [recognizeLoader, setRecognizeLoader] = useState(false);
  const [progress, setProgress] = useState(0);

  const [showPrompt, setShowPrompt] = useState(false);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"register" | "recognize" | null>(null);

  const [faceDetected, setFaceDetected] = useState(false);
  const isLoading = registerLoader || recognizeLoader;

  const captureTimeout = useRef<NodeJS.Timeout | null>(null);

  // Request camera permission
  useEffect(() => {
    (async () => {
      if (!hasPermission) await requestPermission();
    })();
  }, [hasPermission]);

  const uploadWithProgress = (url: string, body: any) =>
    new Promise<any>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) setProgress(Math.round((event.loaded / event.total) * 100));
      };
      xhr.onload = () => (xhr.status === 200 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error(`Status ${xhr.status}`)));
      xhr.onerror = () => reject(new Error("Network error"));
      xhr.send(JSON.stringify(body));
    });

  // Capture & send photo to backend
  const captureAndSend = async () => {
    if (!cameraRef.current || !mode) return;

    try {
      const photo = await cameraRef.current.takePhoto({ flash: "off" });
      const base64 = await RNFS.readFile(photo.path, "base64");

      if (mode === "register") {
        setRegisterLoader(true);
        const data = await uploadWithProgress(`${baseUrl}/check-face`, { image: base64 });
        if (data.registered) {
          Alert.alert("Face Registration", "Face Already Registered! Please use Recognize.");
          setFaceDetected(false);
        } else {
          setFaceDetected(true);
          navigation.navigate("Products", { name: name || "demo", faceImg: base64 });
        }
        setRegisterLoader(false);
        setShowCamera(false);
      } else if (mode === "recognize") {
        setRecognizeLoader(true);
        const data = await uploadWithProgress(`${baseUrl}/recognize-face`, { image: base64 });
        if (data.success) {
          setFaceDetected(true);
          const userName = data.name || "demo";
          const stored = await AsyncStorage.getItem(`order_${userName}`);
          if (stored) navigation.navigate("Orders", { order: JSON.parse(stored), name: userName });
          else Alert.alert("Not Registered", "You are not registered. Please register first.");
        } else {
          Alert.alert("Error", "Face not recognized!");
          setFaceDetected(false);
        }
        setRecognizeLoader(false);
        setShowCamera(false);
      }

      setMode(null);
    } catch (err) {
      console.error(err);
      setRegisterLoader(false);
      setRecognizeLoader(false);
      setShowCamera(false);
      setFaceDetected(false);
      setMode(null);
    }
  };

  // Auto-capture delay after showing camera
  useEffect(() => {
    if (showCamera && faceDetected && !isLoading) {
      // Wait 1.5 seconds of stable detection
      if (captureTimeout.current) clearTimeout(captureTimeout.current);
      captureTimeout.current = setTimeout(() => {
        captureAndSend();
      }, 1500);
    } else {
      if (captureTimeout.current) clearTimeout(captureTimeout.current);
    }
    return () => {
      if (captureTimeout.current) clearTimeout(captureTimeout.current);
    };
  }, [faceDetected, showCamera, isLoading]);

  // Poll backend for face detection (simulate here: just assume face present on camera open)
  // You can replace with a snapshot check or just let user press Capture
  useEffect(() => {
    if (showCamera && !isLoading) {
      setFaceDetected(true); // Simulate user aligning face
    }
  }, [showCamera]);

  if (!device) return <Text>Loading camera...</Text>;
  if (!hasPermission) return <Text>No camera permission</Text>;

  return (
    <LinearGradient colors={["#0f2027", "#203a43", "#2c5364"]} style={styles.container}>
      <Text style={styles.title}>Face Recognition</Text>
      <Text style={styles.subtitle}>Register your face or recognize it securely</Text>

      <View style={styles.buttonRow}>
        <TouchableOpacity disabled={isLoading} onPress={() => setShowPrompt(true)} style={styles.button}>
          <LinearGradient colors={["#36D1DC", "#5B86E5"]} style={styles.gradientButton}>
            <Text style={styles.icon}>👤</Text>
            <Text style={styles.buttonText}>Register</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          disabled={isLoading}
          onPress={() => {
            setMode("recognize");
            setShowCamera(true);
          }}
          style={styles.button}
        >
          <LinearGradient colors={["#FF512F", "#DD2476"]} style={styles.gradientButton}>
            <Text style={styles.icon}>🔍</Text>
            <Text style={styles.buttonText}>Recognize</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Camera Modal */}
      <Modal visible={showCamera} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCameraBox}>
            <Camera style={styles.camera} device={device} isActive={true} photo={true} ref={cameraRef} />
            <View style={styles.overlay}>
              <View style={[styles.faceCircle, { borderColor: faceDetected ? "lime" : "white" }]} />
              <Text style={styles.cameraHint}>{faceDetected ? "Face detected!" : "Align your face inside the circle"}</Text>

              {isLoading && (
                <View style={styles.loadingOverlay}>
                  <ActivityIndicator color="#fff" size="large" />
                  <Text style={{ color: "#fff", marginTop: 5 }}>Uploading... {progress}%</Text>
                </View>
              )}
            </View>

            <TouchableOpacity style={styles.closeButton} onPress={() => setShowCamera(false)}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Name prompt */}
      <Modal visible={showPrompt} transparent animationType="fade">
        <View style={styles.modalContainer}>
          <View style={styles.modalBox}>
            <Text style={styles.promptTitle}>Enter Your Name</Text>
            <TextInput placeholder="Name" placeholderTextColor="grey" style={styles.input} value={name} onChangeText={setName} />
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => setShowPrompt(false)}>
                <Text style={styles.cancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setShowPrompt(false);
                  setMode("register");
                  setShowCamera(true);
                }}
              >
                <Text style={styles.ok}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  title: { fontSize: 28, color: "#fff", fontWeight: "700", marginBottom: 10 },
  subtitle: { fontSize: 16, color: "#dcdcdc", textAlign: "center", marginBottom: 30 },
  buttonRow: { flexDirection: "row", justifyContent: "space-between", width: "100%" },
  button: { flex: 1, marginHorizontal: 10 },
  gradientButton: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 14, borderRadius: 30 },
  icon: { fontSize: 20, marginRight: 8 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  modalContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "rgba(0,0,0,0.5)" },
  modalBox: { backgroundColor: "white", padding: 20, borderRadius: 12, width: "80%" },
  promptTitle: { fontSize: 18, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, marginBottom: 15 },
  actions: { flexDirection: "row", justifyContent: "flex-end" },
  cancel: { marginRight: 20, color: "red" },
  ok: { color: "blue", fontWeight: "bold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "center", alignItems: "center", padding: 20 },
  modalCameraBox: { width: "100%", aspectRatio: 3 / 4, borderRadius: 20, overflow: "hidden", backgroundColor: "black", position: "relative" },
  camera: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: "center", alignItems: "center" },
  faceCircle: { width: 220, height: 220, borderRadius: 110, borderWidth: 3, borderColor: "white", backgroundColor: "rgba(0,0,0,0.2)" },
  cameraHint: { color: "#fff", fontSize: 16, marginTop: 20, textAlign: "center", fontWeight: "500" },
  closeButton: { position: "absolute", top: 15, right: 15, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 20, padding: 8 },
  closeText: { color: "#fff", fontSize: 18, fontWeight: "600" },
  loadingOverlay: { position: "absolute", justifyContent: "center", alignItems: "center", ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)", borderRadius: 20 },
});

import React, { useEffect, useState } from "react";
import { View, Text, Alert, ActivityIndicator } from "react-native";
import { Camera, useCameraDevice, useCameraPermission } from "react-native-vision-camera";
import RNFS from "react-native-fs";

export default function App() {
  const device = useCameraDevice("front");
  const { hasPermission, requestPermission } = useCameraPermission();
  const [cameraRef, setCameraRef] = useState<Camera | null>(null);
  const [hasCaptured, setHasCaptured] = useState(false);
  const [progress, setProgress] = useState<number>(0); // upload percentage
  const [isUploading, setIsUploading] = useState(false);

  const baseUrl = "https://681649721816.ngrok-free.app";

  const registerAPI = async (imgBase64: string) => {
    return new Promise<void>((resolve, reject) => {
      setIsUploading(true);
      setProgress(0);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${baseUrl}/register-face`);

      xhr.setRequestHeader("Content-Type", "application/json");

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percent = Math.round((event.loaded / event.total) * 100);
          setProgress(percent);
        }
      };

      xhr.onload = () => {
        setIsUploading(false);
        if (xhr.status === 200) {
          try {
            const data = JSON.parse(xhr.responseText);
            Alert.alert("Face Registration", data.message || "Registered successfully!");
          } catch (err) {
            Alert.alert("Error", "Invalid response from server");
          }
          resolve();
        } else {
          Alert.alert("Upload failed", `Status: ${xhr.status}`);
          reject(new Error(`Status: ${xhr.status}`));
        }
      };

      xhr.onerror = () => {
        setIsUploading(false);
        Alert.alert("Error", "Network error during upload");
        reject(new Error("Network error"));
      };

      xhr.send(JSON.stringify({ image: imgBase64, name: "demo" }));
    });
  };

  // Ask camera permission
  useEffect(() => {
    (async () => {
      if (!hasPermission) {
        await requestPermission();
      }
    })();
  }, [hasPermission]);

  // Auto capture once
  useEffect(() => {
    const captureAndSend = async () => {
      if (cameraRef && !hasCaptured) {
        try {
          setHasCaptured(true);
          const photo = await cameraRef.takePhoto({ flash: "off" });
          console.log("Photo captured:", photo.path);

          const base64 = await RNFS.readFile(photo.path, "base64");

          await registerAPI(base64);
        } catch (err) {
          console.error("Error:", err);
          setHasCaptured(false); // retry if error
        }
      }
    };

    captureAndSend();
  }, [cameraRef]);

  if (device == null) return <Text>Loading camera...</Text>;
  if (!hasPermission) return <Text>No camera permission</Text>;

  return (
    <View style={{ flex: 1 }}>
      <Camera
        style={{ flex: 1 }}
        device={device}
        isActive={true}
        photo={true}
        ref={(ref) => setCameraRef(ref)}
      />

      {isUploading && (
        <View
          style={{
            position: "absolute",
            bottom: 40,
            alignSelf: "center",
            backgroundColor: "rgba(0,0,0,0.6)",
            padding: 10,
            borderRadius: 10,
          }}
        >
          <ActivityIndicator color="#fff" />
          <Text style={{ color: "#fff", marginTop: 5 }}>
            Uploading... {progress}%
          </Text>
        </View>
      )}
    </View>
  );
}

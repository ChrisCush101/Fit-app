import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.chriscush.time4gains",
  appName: "Time4Gains",
  webDir: "out",
  ios: { contentInset: "never", backgroundColor: "#0b1020" },
  plugins: {
    LocalNotifications: { sound: "bell.caf" },
    SplashScreen: { launchAutoHide: true, launchShowDuration: 0, backgroundColor: "#0b1020" },
  },
};

export default config;

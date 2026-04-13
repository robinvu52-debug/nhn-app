import React from "react";
import {
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

type Props = {
  children: React.ReactNode;
  maxWidth?: number;
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

export default function ResponsiveContainer({
  children,
  maxWidth = 1100,
  padded = true,
  contentStyle,
}: Props) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[
          styles.inner,
          {
            maxWidth: Platform.OS === "web" ? maxWidth : undefined,
            paddingHorizontal: padded ? (Platform.OS === "web" ? 24 : 16) : 0,
          },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    flexGrow: 1,
  },
  inner: {
    width: "100%",
    alignSelf: "center",
    paddingVertical: 20,
  },
});
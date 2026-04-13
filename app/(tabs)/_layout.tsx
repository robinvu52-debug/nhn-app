import { Tabs } from "expo-router";
import { View, Image, Text } from "react-native";
import { Colors } from "../../constants/colors";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        header: () => (
          <View
            style={{
              backgroundColor: Colors.background,
              paddingTop: 50,
              paddingBottom: 14,
              borderBottomWidth: 1,
              borderBottomColor: Colors.border,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 16,
              }}
            >
              <Image
                source={require("../../assets/logo.jpeg")}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                }}
                resizeMode="cover"
              />

              <Text
                style={{
                  fontSize: 20,
                  fontWeight: "900",
                  color: Colors.text,
                  letterSpacing: 1.2,
                }}
              >
                NEIGHBOURHOOD HELP NETWORK
              </Text>

              <View style={{ width: 36 }} />
            </View>
          </View>
        ),

        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopWidth: 1,
          borderTopColor: Colors.border,
          height: 70,
          paddingBottom: 10,
        },

        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.subtext,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarLabel: "Home",
        }}
      />

      <Tabs.Screen
        name="feed"
        options={{
          title: "Feed",
          tabBarLabel: "Feed",
        }}
      />

      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          tabBarLabel: "Messages",
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarLabel: "Profile",
        }}
      />
    </Tabs>
  );
}
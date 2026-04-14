import { Tabs } from "expo-router";
import { View, Image } from "react-native";
import { Colors } from "../../constants/colors";
import { Ionicons } from "@expo/vector-icons";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        header: () => (
          <View
            style={{
              backgroundColor: Colors.background,
              paddingTop: 50,
              paddingBottom: 12,
              alignItems: "center",
              borderBottomWidth: 1,
              borderBottomColor: Colors.border,
            }}
          >
            <Image
              source={require("../../assets/logo.jpeg")}
              style={{ width: 50, height: 50 }}
              resizeMode="contain"
            />
          </View>
        ),

        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopWidth: 0,
          height: 65,
          paddingBottom: 8,
        },

        tabBarActiveTintColor: "#6C63FF",
        tabBarInactiveTintColor: "#A0A7C2",

        tabBarIcon: ({ color, size, focused }) => {
          let iconName: any;

          if (route.name === "index") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "feed") {
            iconName = focused ? "list" : "list-outline";
          } else if (route.name === "messages") {
            iconName = focused ? "chatbubble" : "chatbubble-outline";
          } else if (route.name === "profile") {
            iconName = focused ? "person" : "person-outline";
          }

          return <Ionicons name={iconName} size={22} color={color} />;
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="feed" options={{ title: "Feed" }} />
      <Tabs.Screen name="messages" options={{ title: "Messages" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
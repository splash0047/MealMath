import { Linking } from "react-native";
import { outletLink } from "./outlet";

export async function openRestaurant(url: string) {
  if (outletLink(url) !== url) throw Error("Invalid restaurant link");
  if (
    typeof location !== "undefined" &&
    location.origin === "https://appassets.androidplatform.net"
  ) {
    // The offline host intercepts same-window navigation for the external app.
    location.assign(url);
    return;
  }
  await Linking.openURL(url);
}

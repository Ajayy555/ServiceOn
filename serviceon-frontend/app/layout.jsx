import "./globals.css";
import { ReduxProvider } from "@/components/providers/ReduxProvider";

export const metadata = {
  title: "ServiceON — Doorstep Cooking & Cleaning Services Chandigarh",
  description: "Book doorstep home services (cleaning, cooking, plumbing, salon) in Chandigarh Tricity. AI Assistant, 20% discount on online payments.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ReduxProvider>{children}</ReduxProvider>
      </body>
    </html>
  );
}

import { createRoot } from "react-dom/client";
import { forgetRetired } from "./storage/settings.js";
import App from "./ui/App.jsx";

forgetRetired();
createRoot(document.getElementById("root")).render(<App />);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import SkillPage from "./SkillPage.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <SkillPage />
  </StrictMode>,
);

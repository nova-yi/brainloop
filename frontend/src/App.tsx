import { Route, Routes } from "react-router-dom";

import Layout from "./components/Layout";
import Study from "./pages/Study";
import Mistakes from "./pages/Mistakes";
import Decks from "./pages/Decks";
import DeckDetail from "./pages/DeckDetail";
import Generate from "./pages/Generate";
import Stats from "./pages/Stats";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Study />} />
        <Route path="/mistakes" element={<Mistakes />} />
        <Route path="/decks" element={<Decks />} />
        <Route path="/decks/:id" element={<DeckDetail />} />
        <Route path="/generate" element={<Generate />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="*" element={<Study />} />
      </Route>
    </Routes>
  );
}

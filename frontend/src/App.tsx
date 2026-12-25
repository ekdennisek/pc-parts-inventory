import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import { ApiBoundary } from "./components/ApiBoundary";
import { Navigation } from "./components/Navigation";
import { HomePage } from "./pages/HomePage";
import { PartPage } from "./pages/PartPage";
import { BuildPlannerPage } from "./pages/BuildPlannerPage";
import { BuildsPage } from "./pages/BuildsPage";
import { CpuCollectionsPage } from "./pages/CpuCollectionsPage";
import { GamesPage } from "./pages/GamesPage";
import "./App.css";

function Pages() {
    const { pathname } = useLocation();

    // Keyed by path, so navigating shows the loading state right away instead of the old page
    return (
        <ApiBoundary key={pathname}>
            <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/build-planner" element={<BuildPlannerPage />} />
                <Route path="/builds" element={<BuildsPage />} />
                <Route path="/cpu-collections" element={<CpuCollectionsPage />} />
                <Route path="/games" element={<GamesPage />} />
                <Route path="/:partType" element={<PartPage />} />
            </Routes>
        </ApiBoundary>
    );
}

function App() {
    return (
        <Router>
            <div className="App">
                <Navigation />
                <main className="main-content">
                    <Pages />
                </main>
            </div>
        </Router>
    );
}

export default App;

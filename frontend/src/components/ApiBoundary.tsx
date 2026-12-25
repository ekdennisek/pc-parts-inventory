import React, { Component, Suspense } from "react";
import { forgetFailedCalls } from "../api/client";
import "./ApiBoundary.css";

type Props = { children: React.ReactNode };
type State = { hasError: boolean };

/** Shows a loading message while the page waits for data, and a retry button if that fails */
export class ApiBoundary extends Component<Props, State> {
    state: State = { hasError: false };

    static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    componentDidCatch() {
        forgetFailedCalls();
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="api-status" role="alert">
                    <h1>Something went wrong</h1>
                    <p>The page could not be loaded.</p>
                    <button type="button" onClick={() => this.setState({ hasError: false })}>
                        Try again
                    </button>
                </div>
            );
        }

        return (
            <Suspense
                fallback={
                    <div className="api-status loading wb-mono" role="status">
                        Loading…
                    </div>
                }
            >
                {this.props.children}
            </Suspense>
        );
    }
}

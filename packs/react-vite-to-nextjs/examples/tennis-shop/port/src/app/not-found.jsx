// The original has no catch-all route: React Router shows its own error element, outside the page layout.
export default function NotFound() {
    return (
        <>
            <h2>Unexpected Application Error!</h2>
            <h3 style={{ fontStyle: "italic" }}>404 Not Found</h3>
        </>
    );
}

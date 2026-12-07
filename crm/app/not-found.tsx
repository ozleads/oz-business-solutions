import Link from "next/link";

export default function NotFound() {
  return (
    <main className="login-screen">
      <div className="login-card">
        <h1>That page is not here.</h1>
        <p>
          <Link href="/">Back</Link>
        </p>
      </div>
    </main>
  );
}

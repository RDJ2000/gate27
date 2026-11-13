"use client";

export function LogoutButton() {
  return (
    <button
      className="muted text-sm underline"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.assign("/login");
      }}
    >
      Log out
    </button>
  );
}

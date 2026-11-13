import { Suspense } from "react";
import { PapersClient } from "./PapersClient";

export default function PapersPage() {
  return (
    <Suspense>
      <PapersClient />
    </Suspense>
  );
}

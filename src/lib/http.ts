import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ImportValidationError } from "./import-file";
import { AppError } from "./store";

export function handleApiError(err: unknown) {
  if (err instanceof AppError || err instanceof ImportValidationError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const first = err.issues[0]?.message || "Invalid request payload.";
    return NextResponse.json({ error: first }, { status: 400 });
  }
  console.error("[ajaia-docs API error]", err);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}

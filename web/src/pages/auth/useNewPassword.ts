import { useState } from "react";
import { newPasswordProblem } from "@/services/auth/password";

/** New password plus confirmation. `problem` is the local check (the server stays the final authority). */
export function useNewPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const problem = newPasswordProblem(password) ?? (password !== confirm ? "The two passwords do not match." : null);
  const clear = () => { setPassword(""); setConfirm(""); };
  return { password, setPassword, confirm, setConfirm, problem, clear };
}

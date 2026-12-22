import Link from "next/link";
import { CarFront, ArrowLeft } from "lucide-react";
import styles from "./layout.module.css";
export default function AuthLayout({children}:{children:React.ReactNode}) {
  return <div className={styles.page}><header><Link href="/" className={styles.brand}><CarFront size={25} /> Vehicle Expense Manager</Link><Link href="/"><ArrowLeft size={14} /> Back to home</Link></header><main>{children}</main><footer>Your personal workspace. Stored on this computer.</footer></div>;
}

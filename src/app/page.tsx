import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CarFront, Check, ChevronRight, ClipboardList, Fuel, HardDrive, LayoutDashboard, LockKeyhole, ReceiptText, ShieldCheck, TrendingUp, Wallet, Wrench } from "lucide-react";
import styles from "./landing.module.css";

export const metadata: Metadata = {
  title: "Vehicle Expense Manager | A clearer picture of every journey",
  description: "Keep vehicle expenses, fuel logs and maintenance organized in one private, local workspace.",
};
const services = [
  { icon: CarFront, title: "Every vehicle, organized", text: "Give each car, motorcycle or scooter its own space, with details, mileage and a complete expense history." },
  { icon: ReceiptText, title: "Know where your money goes", text: "Record everyday expenses, attach receipts and find any transaction with simple filters." },
  { icon: Fuel, title: "Make sense of fuel costs", text: "Track fill-ups, charging and spending. See fuel efficiency when your records provide enough information." },
  { icon: Wrench, title: "Stay ahead of maintenance", text: "Keep service history together and set reminders by date or mileage for whatever comes next." },
  { icon: TrendingUp, title: "See the bigger picture", text: "Explore spending trends, compare vehicles and export reports to help plan your next move." },
  { icon: HardDrive, title: "Keep your records close", text: "Store data on this computer, import existing CSV records and create complete local recovery backups." },
];
function Brand() {
  return <Link className={styles.brand} href="/" aria-label="Vehicle Expense Manager home"><span className={styles.brandIcon}><CarFront size={23} strokeWidth={1.8} /></span><span>Vehicle Expense<span className={styles.brandSecond}>Manager</span></span></Link>;
}
function WorkspacePreview() {
  return <figure className={styles.preview} aria-label="Illustrative dashboard preview with example spending, never personal account data">
    <div className={styles.previewBar}><div className={styles.windowDots}><i /><i /><i /></div><span>YOUR PERSONAL WORKSPACE</span><LockKeyhole size={13} /></div>
    <div className={styles.previewBody}>
      <div className={styles.previewHeading}><span><small>A LITTLE CLARITY, EVERY DAY</small><h2>Your overview</h2></span><span className={styles.previewPeriod}>This month</span></div>
      <div className={styles.previewStats}><div><span><Wallet size={15} /> Total expenses</span><strong>৳ 7,840</strong><small>Across your vehicles</small></div><div><span><Fuel size={15} /> Fuel & energy</span><strong>৳ 4,900</strong><small>A clearer view of costs</small></div></div>
      <div className={styles.previewChart}><div className={styles.previewChartTitle}><strong>Expense overview</strong><span><i /> Spending</span></div><div className={styles.chartBars} aria-hidden="true">{[38, 57, 44, 76, 63, 88].map((height, i) => <div key={i}><span style={{ height: `${height}%` }} /><small>{["Apr", "May", "Jun", "Jul", "Aug", "Sep"][i]}</small></div>)}</div></div>
      <div className={styles.previewExpense}><span className={styles.expenseIcon}><Wrench size={17} /></span><div><strong>General servicing</strong><small>Maintenance · Personal vehicle</small></div><b>৳ 2,100</b></div>
    </div><figcaption><Check size={13} /> An example of what clarity looks like. Illustrative data only.</figcaption>
  </figure>;
}
export default function Home() {
  return <div className={styles.page} id="top">
    <a className="skip-link" href="#landing-main">Skip to content</a>
    <header className={styles.header}><div className={styles.headerInner}><Brand /><nav aria-label="Main navigation" className={styles.navigation}><a href="#services">Features</a><a href="#how-it-works">How it works</a><a href="#your-data">Your data</a></nav><Link href="/login" className={styles.headerCta}>Sign In <ArrowRight size={15} /></Link></div></header>
    <main id="landing-main">
      <section className={`${styles.container} ${styles.hero}`} aria-labelledby="hero-title"><div className={styles.heroCopy}>
        <span className={styles.eyebrow}><span /> LESS ADMIN. MORE PEACE OF MIND.</span><h1 id="hero-title">Every journey.<br />Every expense.<br /><em>One clear picture.</em></h1>
        <p>Take the guesswork out of vehicle ownership. Keep expenses, fuel and maintenance together in a workspace that feels easy from day one.</p>
        <div className={styles.heroActions}><Link href="/register" className={styles.primaryButton}>Create your workspace <ArrowRight size={17} /></Link><a href="#how-it-works" className={styles.secondaryButton}>See how it works <ChevronRight size={16} /></a></div>
        <div className={styles.heroReassurance}>{["Local storage", "Multiple vehicles", "No cloud required"].map(t => <span key={t}><Check size={15} />{t}</span>)}</div>
      </div><WorkspacePreview /></section>
      <div className={styles.trustStrip}><div className={styles.container}><span><CarFront size={19} /> Made for personal vehicles</span><span><ShieldCheck size={19} /> Separate local accounts</span><span><HardDrive size={19} /> Your records stay on this computer</span></div></div>
      <section className={`${styles.container} ${styles.section}`} id="services" aria-labelledby="services-title"><div className={styles.sectionIntro}><span className={styles.eyebrow}>A PLACE FOR THE DETAILS</span><h2 id="services-title">Everything your vehicle needs.<br />Nothing to get in your way.</h2><p>From a quick fuel stop to your next service, build a useful history without making it another chore.</p></div><div className={styles.servicesGrid}>{services.map(({icon:Icon,title,text}) => <article key={title} className={styles.service}><span className={styles.serviceIcon}><Icon size={23} strokeWidth={1.6} /></span><h3>{title}</h3><p>{text}</p></article>)}</div></section>
      <section className={styles.howSection} id="how-it-works" aria-labelledby="how-title"><div className={`${styles.container} ${styles.section}`}><div className={styles.sectionIntro}><span className={styles.eyebrow}>A SIMPLE ROUTINE</span><h2 id="how-title">A few details today.<br />A better overview tomorrow.</h2></div><ol className={styles.steps}>{[
        {icon:CarFront,title:"Add your vehicle",text:"Start with the basics and a dated odometer reading. Add more vehicles whenever you need."},
        {icon:ClipboardList,title:"Log it as you go",text:"Record fuel, services and everyday spending. Bring older records with you using CSV import."},
        {icon:LayoutDashboard,title:"Let the picture come together",text:"Review your dashboard, check reminders and understand what each vehicle costs to run."},
      ].map(({icon:Icon,title,text},i) => <li key={title}><div className={styles.stepTop}><span>0{i+1}</span><Icon size={25} strokeWidth={1.5} /></div><h3>{title}</h3><p>{text}</p></li>)}</ol></div></section>
      <section className={`${styles.container} ${styles.privacy}`} id="your-data" aria-labelledby="privacy-title"><div className={styles.privacyMark}><ShieldCheck size={48} strokeWidth={1.2} /><span>LOCAL BY DESIGN</span></div><div><span className={styles.eyebrow}>PERSONAL RECORDS. PERSONAL SPACE.</span><h2 id="privacy-title">A workspace that stays close to home.</h2><p>Each account has its own vehicle records and files on this computer. No cloud database or external account is needed. Complete backups help you keep an extra recovery copy somewhere safe.</p><a href="#get-started" className={styles.inlineLink}>Make room for a little clarity <ArrowRight size={15} /></a></div></section>
      <section className={styles.ctaSection} id="get-started" aria-labelledby="cta-title"><div className={styles.container}><span className={styles.eyebrow}>READY WHEN YOU ARE</span><h2 id="cta-title">Your next journey starts<br />with a clearer picture.</h2><p>Bring your vehicle details. We’ll help you keep the rest organized.</p><Link href="/register" className={styles.lightButton}>Create your workspace <ArrowRight size={17} /></Link><small>Already have a local account? <Link href="/login">Sign in <ArrowRight size={12} /></Link></small></div></section>
    </main>
    <footer className={styles.footer}><div className={styles.container}><div className={styles.footerTop}><div><Brand /><p>A little organization for the road ahead.</p></div><nav aria-label="Footer navigation"><a href="#services">Features</a><a href="#how-it-works">How it works</a><a href="#your-data">Your data</a><Link href="/login">Sign in</Link></nav></div><div className={styles.footerBottom}><span>Vehicle Expense Manager · v0.1.0</span><span>Built for everyday ownership. Stored locally.</span></div></div></footer>
  </div>;
}

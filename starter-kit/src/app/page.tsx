import ScanningFlow from "@/components/ScanningFlow";
import MessageSidebar from "@/components/MessageSidebar";

export default function Home() {
  return (
    <main className="min-h-screen bg-black">
      <ScanningFlow />
      <MessageSidebar patientId="patient-001" />
    </main>
  );
}
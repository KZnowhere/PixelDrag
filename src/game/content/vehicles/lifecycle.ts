import { releaseReportRoot, type VehicleLifecycleRecord } from "../../domain/vehicles/lifecycle";
import { kairoId } from "./diesel-truck/kairo-d300-ec-2026";

const root = releaseReportRoot("diesel-truck", kairoId);

/** Planning records are independent of vehicle packages. No prototype can be promoted here. */
export const vehicleLifecycleRecords: readonly VehicleLifecycleRecord[] = Object.freeze([
  {
    vehicleId: kairoId,
    category: "diesel-truck",
    history: [
      { status: "PLANNED", date: "2026-12-14", reference: "Vehicle Catalog Refactor / planned individual content PR" },
      { status: "IN_DEVELOPMENT", date: "2026-12-14", reference: "D01–D09 · docs/kairo-d300.md" },
      { status: "CALIBRATION", date: "2026-12-14", reference: "D10–D12 · kairoBenchmark.test.ts" },
      { status: "QA_REVIEW", date: "2026-12-14", reference: "D12 · e2e/kairo.catalog.spec.ts" },
      { status: "RELEASED", date: "2026-12-14", reference: "D12 · local game catalog · docs/kairo-d300.md" },
    ],
    approval: {
      reviewedBy: "OpenAI Codex (local technical review)",
      reviewedOn: "2026-12-14",
      contentSha256: "29a3b9b714945b8233469e4d726b9193bb42c1f05833993327b98e89b2170e3b",
      manifestSha256: "04b4636f6d5860b0069a380ff4eb0d8d01fb1cc2d6b276dd9b37724c7120db85",
      reports: [
        { gate: "specification", path: root + "specification.json", sha256: "2fa3784702e6a0c75350fa63f2de20dcca4ce3ed5909626d618dfd8af1c6ebe5" },
        { gate: "mechanical", path: root + "mechanical.json", sha256: "949a80547c29b26e191b707ed8ed8264cf3501ba019fd3ecf3e94b18f4388317" },
        { gate: "visual", path: root + "visual.json", sha256: "3ac127fc5e30deafa605ceb945281ece56102456d0720b1f26e38db3da08aa15" },
        { gate: "audio", path: root + "audio.json", sha256: "5d6de71252c587f9d964dc8dbd78318f955f5862f62c1882f3749778a42ff207" },
        { gate: "calibration", path: root + "calibration.json", sha256: "a22b98973325740d8ca75a7e9eea88b19039d63e2a23bba75a5f37e39dfbb21b" },
        { gate: "gameplay", path: root + "gameplay.json", sha256: "1dc6aa2932b3cc35137b7007e81134c127966da48323345d06a9f22c4b28d867" },
        { gate: "responsive", path: root + "responsive.json", sha256: "84a97a53f705070e7d222979ba54b519a80b0adf41531097e4deaa3320a590b3" },
        { gate: "persistence", path: root + "persistence.json", sha256: "f3f00e38c5a0b8dad515c0fb4f304964d60e8063c19b9131ac72be76b01e7e56" },
        { gate: "rights", path: root + "rights.json", sha256: "1308e136e65ca5f535e34f97428895d0ca4120c9560f6124bc002c8b486d4a04" },
      ],
    },
  },
]);

import { useApp } from "../context/AppContext";
import { Badge } from "../components/ui";

export default function KycManagement() {
  const { customers, setCustomers, toast } = useApp();
  const set = (id, kyc) => {
    setCustomers(customers.map((c) => (c.id === id ? { ...c, kyc } : c)));
    toast(`KYC set to ${kyc} (demo)`);
  };
  return (
    <>
      <h2>Customers & KYC</h2>
      <p className="muted">
        Dummy documents only. No real identity data is stored.
      </p>
      <div className="card tablewrap kyc-tablewrap">
        <table className="kyc-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Mobile</th>
              <th>Aadhaar</th>
              <th>Licence</th>
              <th>PAN</th>
              <th>Status</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td>{c.id}</td>
                <td>{c.name}</td>
                <td>{c.mobile}</td>
                <td>{c.aadhaar}</td>
                <td>{c.licence}</td>
                <td>{c.pan}</td>
                <td>
                  <Badge s={c.kyc} />
                </td>
                <td>
                  <select
                    value={c.kyc}
                    onChange={(e) => set(c.id, e.target.value)}
                  >
                    {[
                      "Pending",
                      "Approved",
                      "Rejected",
                      "Re-upload Required",
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

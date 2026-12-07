import type { Metadata } from "next";
import { AccessButton, StaffInvite } from "@/components/StaffPanel";
import { requireStaff } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ROLE_LABEL, type Role } from "@/lib/labels";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const actor = await requireStaff("staff");
  const [users, departments] = await Promise.all([
    prisma.user.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }], include: { department: true } }),
    prisma.department.findMany({ orderBy: { label: "asc" } }),
  ]);

  return (
    <>
      <header className="page-head">
        <div>
          <h1>Settings</h1>
          <p>Invite staff and turn a login off. Departments still route a website lead.</p>
        </div>
      </header>
      <section className="section">
        <h2>People</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Department</th>
                <th>Access</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>{ROLE_LABEL[user.role as Role]}</td>
                  <td>{user.department.label}</td>
                  <td>
                    {user.isActive ? "On" : "Off"}{" "}
                    {user.id === actor.id ? null : <AccessButton userId={user.id} active={user.isActive} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="section">
        <StaffInvite departments={departments.map((department) => ({ id: department.id, label: department.label }))} />
      </section>
      <section className="section">
        <h2>Departments</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Department</th>
                <th>Inbox</th>
                <th>What it is for</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => (
                <tr key={department.id}>
                  <td>{department.label}</td>
                  <td>
                    <a href={`mailto:${department.email}`}>{department.email}</a>
                  </td>
                  <td>{department.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted section-note">
          General and Support are routing inboxes. Marketing, Sales, Client success, and Operations are the working departments.
        </p>
      </section>
    </>
  );
}

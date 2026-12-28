import { Ban, CircleCheck, KeyRound, Pencil, Trash2 } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { api } from "../app/api";
import { userChanged } from "../app/session";
import { useAppDispatch, useMe } from "../app/store";
import type { DeliveryRule, Settings, Staff } from "../app/types";
import { Badge, Button, Card, Check, Field, FormDialog, IconButton, Input, Load, PageHead, Pager, Select, Table, Tabs, useAction, useFilters } from "../components/ui";
import { dayTime } from "../lib/format";

const tabs = [
  { value: "", label: "Shop", adminOnly: false },
  { value: "delivery", label: "Delivery areas", adminOnly: false },
  { value: "staff", label: "Staff", adminOnly: true },
  { value: "activity", label: "Activity", adminOnly: true },
  { value: "account", label: "My account", adminOnly: false },
];

export default function SettingsPage() {
  const isAdmin = useMe()?.role === "admin";
  const { get, set } = useFilters();
  const shown = tabs.filter(({ adminOnly }) => isAdmin || !adminOnly);
  const tab = shown.some(({ value }) => value === get("tab")) ? get("tab") : "";
  return (
    <>
      <PageHead title="Settings" />
      <Tabs value={tab} onChange={(value) => set({ tab: value, page: 1 })} options={shown} />
      {tab === "" && <ShopSettings canChange={isAdmin} />}
      {tab === "delivery" && <DeliveryAreas canChange={isAdmin} />}
      {tab === "staff" && <StaffList />}
      {tab === "activity" && <Activity />}
      {tab === "account" && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <MyDetails />
          <Password />
        </div>
      )}
    </>
  );
}

function ShopSettings({ canChange }: { canChange: boolean }) {
  const query = api.useSettingsQuery();
  return <Load query={query}>{query.data && <ShopForm settings={query.data} canChange={canChange} />}</Load>;
}
const careFields = [
  ["businessName", "Business name"], ["grievanceOfficer", "Grievance officer"], ["email", "Email"], ["phone", "Mobile number"], ["address", "Address"],
] as const;
function ShopForm({ settings, canChange }: { settings: Settings; canChange: boolean }) {
  const [save, { isLoading }] = api.useSaveSettingsMutation();
  const run = useAction();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const number = (name: keyof Settings) => Number(data.get(name));
    const care = Object.fromEntries(careFields.map(([name]) => [name, String(data.get(name)).trim()]));
    await run(
      save({
        shippingFee: number("shippingFee"), freeShippingFrom: number("freeShippingFrom"), paymentHoldMinutes: number("paymentHoldMinutes"),
        dispatchDays: number("dispatchDays"), deliveryDaysMin: number("deliveryDaysMin"), deliveryDaysMax: number("deliveryDaysMax"),
        remoteDeliveryDaysMin: number("remoteDeliveryDaysMin"), remoteDeliveryDaysMax: number("remoteDeliveryDaysMax"), reportHours: number("reportHours"),
        codEnabled: data.has("codEnabled"), onlinePaymentsEnabled: data.has("onlinePaymentsEnabled"), guestCheckout: data.has("guestCheckout"),
        customerCare: Object.values(care).some(Boolean) ? (care as Settings["customerCare"]) : null,
      }).unwrap(),
      "The settings were saved.",
    );
  };
  const amount = (name: keyof Settings, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <Input name={name} type="number" min={0} step={name === "shippingFee" || name === "freeShippingFrom" ? "0.01" : 1} required defaultValue={Number(settings[name])} />
    </Field>
  );
  return (
    <form onSubmit={submit}>
      <fieldset disabled={!canChange} className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Delivery">
          <Grid>
            {amount("shippingFee", "Delivery charge in ₹")}
            {amount("freeShippingFrom", "Free delivery from ₹")}
            {amount("dispatchDays", "Working days until a parcel leaves")}
            <span className="max-sm:hidden" />
            {amount("deliveryDaysMin", "On the road, from days")}
            {amount("deliveryDaysMax", "to days")}
            {amount("remoteDeliveryDaysMin", "Remote places, from days")}
            {amount("remoteDeliveryDaysMax", "to days")}
          </Grid>
        </Card>
        <Card title="Orders and payment">
          <div className="flex flex-col gap-4 p-4">
            <Check name="codEnabled" defaultChecked={settings.codEnabled} label="Cash on delivery" />
            <Check
              name="onlinePaymentsEnabled" defaultChecked={settings.onlinePaymentsEnabled}
              label={<>UPI, card and NetBanking<span className="block text-xs text-umber">No payment provider is connected yet. Until then staff has to mark each payment as received.</span></>}
            />
            <Check name="guestCheckout" defaultChecked={settings.guestCheckout} label="Orders without an account" />
            {amount("paymentHoldMinutes", "Cancel unpaid online orders after minutes", "Their stock becomes free again.")}
            {amount("reportHours", "Hours to report a problem after delivery")}
          </div>
        </Card>
        <Card title="Customer care" className="xl:col-span-2">
          <Grid>
            {careFields.map(([name, label]) => (
              <Field key={name} label={label} className={name === "address" ? "sm:col-span-2" : ""}>
                <Input name={name} type={name === "email" ? "email" : "text"} defaultValue={settings.customerCare?.[name] ?? ""} />
              </Field>
            ))}
            <p className="text-xs text-umber sm:col-span-2">Indian e-commerce rules require these details on the website. Fill in all of them or none.</p>
          </Grid>
        </Card>
        {canChange && (
          <Button type="submit" look="primary" busy={isLoading} className="justify-self-start">Save settings</Button>
        )}
      </fieldset>
    </form>
  );
}
const Grid = ({ children }: { children: ReactNode }) => <div className="grid gap-4 p-4 sm:grid-cols-2">{children}</div>;

/** The first and the last PIN code of an area: 171 stands for 171000 – 171999. */
const pinRange = (prefix: string) => (prefix.length === 6 ? prefix : `${prefix.padEnd(6, "0")} – ${prefix.padEnd(6, "9")}`);

function DeliveryAreas({ canChange }: { canChange: boolean }) {
  const query = api.useDeliveryRulesQuery();
  const [save] = api.useSaveDeliveryRuleMutation();
  const [remove] = api.useDeleteDeliveryRuleMutation();
  const [deleting, setDeleting] = useState<DeliveryRule | null>(null);
  const [open, setOpen] = useState<DeliveryRule | "new" | null>(null);
  const rule = open === "new" ? undefined : open;
  return (
    <Card title="Areas with special rules" action={canChange && <Button onClick={() => setOpen("new")}>Add area</Button>}>
      <p className="border-b border-sand px-4 py-3 text-umber">
        All other PIN codes: we deliver, normal speed, cash on delivery allowed. If several areas match, the longest number wins. The remote areas here are a first guess; compare them with your courier’s list.
      </p>
      <Load query={query} empty={!query.data?.length && "No special areas"}>
        <Table columns={["PIN codes", "Area", "Delivery", "Cash on delivery", ""]}>
          {query.data?.map((item) => (
            <tr key={item.prefix}>
              <td className="text-base font-bold whitespace-nowrap tabular-nums">{pinRange(item.prefix)}</td>
              <td>{item.label}</td>
              <td>{!item.isServiceable ? <Badge tone="red">No</Badge> : item.isRemote ? <Badge tone="amber">Remote</Badge> : <Badge tone="green">Normal</Badge>}</td>
              <td>{item.codAllowed ? "Yes" : "No"}</td>
              <td>
                {canChange && (
                  <span className="flex justify-end gap-1">
                    <IconButton label={`Change ${item.label}`} onClick={() => setOpen(item)}><Pencil /></IconButton>
                    <IconButton danger label={`Delete ${item.label}`} onClick={() => setDeleting(item)}><Trash2 /></IconButton>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </Load>
      {deleting && (
        <FormDialog danger title={`Delete ${deleting.label}?`} submit="Delete" onClose={() => setDeleting(null)} onSubmit={() => remove(deleting.prefix).unwrap()}>
          <p>The PIN codes {pinRange(deleting.prefix)} then follow the normal rules, or those of a wider area.</p>
        </FormDialog>
      )}
      {open && (
        <FormDialog
          title={rule ? rule.label : "New area"}
          submit="Save"
          onClose={() => setOpen(null)}
          onSubmit={(data) =>
            save({
              prefix: rule?.prefix ?? String(data.get("prefix")), label: String(data.get("label")), isServiceable: data.has("isServiceable"),
              isRemote: data.has("isRemote"), codAllowed: data.has("codAllowed"),
            }).unwrap()
          }
        >
          <Field label="PIN codes starting with" hint="1 to 6 digits. 171 means 171000 – 171999.">
            <Input name="prefix" required inputMode="numeric" pattern="[1-9][0-9]{0,5}" title="1 to 6 digits" disabled={Boolean(rule)} defaultValue={rule?.prefix} />
          </Field>
          <Field label="Name of the area"><Input name="label" required maxLength={80} defaultValue={rule?.label} /></Field>
          <Check name="isServiceable" label="We deliver there" defaultChecked={rule?.isServiceable ?? true} />
          <Check name="isRemote" label="Remote: takes longer" defaultChecked={rule?.isRemote ?? false} />
          <Check name="codAllowed" label="Cash on delivery allowed" defaultChecked={rule?.codAllowed ?? true} />
        </FormDialog>
      )}
    </Card>
  );
}

function StaffList() {
  const me = useMe();
  const query = api.useStaffQuery();
  const [add] = api.useAddStaffMutation();
  const [change] = api.useChangeStaffMutation();
  const run = useAction();
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<Staff | null>(null);
  const [password, setPassword] = useState<string | null>(null);
  return (
    <>
      {password && (
        <Card className="p-4">
          <p>
            First password: <code className="rounded bg-cream px-2 py-1 font-bold select-all">{password}</code>
          </p>
          <p className="my-2 text-umber">Give it to the person now. It is not shown again. They can change it under Settings, My account.</p>
          <Button onClick={() => setPassword(null)}>I have saved it</Button>
        </Card>
      )}
      <Card title="Staff" action={<Button onClick={() => setAdding(true)}>Add person</Button>}>
        <p className="border-b border-sand px-4 py-3 text-umber">Staff can work on orders, stock, products and customers. Only admins can change settings, manage staff and message all customers.</p>
        <Load query={query}>
          <Table columns={["Person", "Role", "Last signed in", ""]}>
            {query.data?.map((person) => (
              <tr key={person.id}>
                <td>
                  <strong>{person.name}</strong> {person.status === "blocked" && <Badge tone="red">Blocked</Badge>}
                  <span className="block text-xs text-umber">{person.username && `${person.username} · `}{person.email}</span>
                </td>
                <td>
                  <Select
                    aria-label={`Role of ${person.name}`} value={person.role} disabled={person.id === me?.id} className="w-28!"
                    onChange={(event) => run(change({ id: person.id, role: event.target.value }).unwrap(), "The role was changed.")}
                  >
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </Select>
                </td>
                <td className="text-umber">{person.lastLoginAt ? dayTime(person.lastLoginAt) : "Never"}</td>
                <td>
                  {person.id !== me?.id && (
                    <span className="flex justify-end gap-1">
                      <IconButton label={`New password for ${person.name}`} onClick={() => setResetting(person)}><KeyRound /></IconButton>
                      <IconButton
                        danger={person.status === "active"} label={`${person.status === "active" ? "Block" : "Unblock"} ${person.name}`}
                        onClick={() => run(change({ id: person.id, status: person.status === "active" ? "blocked" : "active" }).unwrap(), person.status === "active" ? "The person is blocked." : "The person can sign in again.")}
                      >
                        {person.status === "active" ? <Ban /> : <CircleCheck />}
                      </IconButton>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </Load>
      </Card>
      {adding && (
        <FormDialog
          title="Add a person" submit="Add" onClose={() => setAdding(false)}
          onSubmit={async (data) => setPassword((await add({ name: String(data.get("name")), email: String(data.get("email")), role: String(data.get("role")) }).unwrap()).password)}
        >
          <Field label="Name"><Input name="name" required minLength={2} maxLength={80} /></Field>
          <Field label="Email"><Input name="email" type="email" required /></Field>
          <Field label="Role"><Select name="role"><option value="staff">Staff</option><option value="admin">Admin</option></Select></Field>
        </FormDialog>
      )}
      {resetting && (
        <FormDialog
          title={`New password for ${resetting.name}?`} submit="Make new password" onClose={() => setResetting(null)}
          onSubmit={async () => setPassword((await change({ id: resetting.id, resetPassword: true }).unwrap()).password)}
        >
          <p>The old password stops working and the person is signed out everywhere.</p>
        </FormDialog>
      )}
    </>
  );
}

function Activity() {
  const { page, set } = useFilters();
  const query = api.useAuditQuery({ page, limit: 50 });
  const { items = [], meta } = query.data ?? {};
  return (
    <Card>
      <Load query={query} empty={!items.length && "Nothing yet"}>
        <Table columns={["When", "Who", "What", "Details"]}>
          {items.map((entry) => (
            <tr key={entry.id} className="align-top">
              <td className="whitespace-nowrap text-umber">{dayTime(entry.createdAt)}</td>
              <td className="whitespace-nowrap">{entry.actor ?? "–"}</td>
              <td className="whitespace-nowrap">{entry.entity.replaceAll("_", " ")}: {entry.action.replaceAll("_", " ")}</td>
              <td><span className="line-clamp-2 text-xs break-all text-umber">{Object.keys(entry.details).length ? JSON.stringify(entry.details) : ""}</span></td>
            </tr>
          ))}
        </Table>
      </Load>
      <Pager meta={meta} onPage={(next) => set({ page: next })} />
    </Card>
  );
}

function MyDetails() {
  const me = useMe();
  const dispatch = useAppDispatch();
  const [save, { isLoading }] = api.useChangeMeMutation();
  const run = useAction();
  if (!me) return null;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name)).trim();
    const change = async () =>
      dispatch(
        userChanged(
          await save({
            name: text("name"), username: text("username").toLowerCase() || null, email: text("email"),
            currentPassword: String(data.get("password")),
          }).unwrap(),
        ),
      );
    if (await run(change(), "Your details were saved.")) (form.elements.namedItem("password") as HTMLInputElement).value = "";
  };
  return (
    <Card title="Name and sign-in">
      <form onSubmit={submit} className="flex flex-col gap-4 p-4">
        <Field label="Name"><Input name="name" autoComplete="name" defaultValue={me.name} required minLength={2} maxLength={80} /></Field>
        <Field label="Username" hint="3 to 30 letters, numbers, dots or dashes. You can sign in with it or with your email.">
          <Input
            name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} defaultValue={me.username ?? ""}
            pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,29}" title="3 to 30 letters, numbers, dots or dashes, starting with a letter or number"
          />
        </Field>
        <Field label="Email"><Input name="email" type="email" autoComplete="email" defaultValue={me.email} required /></Field>
        <Field label="Current password" hint="So nobody else can change this at your open computer"><Input name="password" type="password" autoComplete="current-password" required /></Field>
        <Button type="submit" look="primary" busy={isLoading} className="self-start">Save</Button>
      </form>
    </Card>
  );
}

function Password() {
  const [save, { isLoading }] = api.useChangePasswordMutation();
  const run = useAction();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = { currentPassword: String(data.get("current")), newPassword: String(data.get("new")) };
    if (await run(save(body).unwrap(), "Your password was changed. Other devices are signed out.")) form.reset();
  };
  return (
    <Card title="Password">
      <form onSubmit={submit} className="flex flex-col gap-4 p-4">
        <Field label="Current password"><Input name="current" type="password" autoComplete="current-password" required /></Field>
        <Field label="New password" hint="At least 8 characters with a letter and a number"><Input name="new" type="password" autoComplete="new-password" required minLength={8} /></Field>
        <Button type="submit" look="primary" busy={isLoading} className="self-start">Change password</Button>
      </form>
    </Card>
  );
}

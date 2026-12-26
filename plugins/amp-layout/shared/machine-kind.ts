// A machine's section and look, as the layout sorts and draws it (pure): This device is Local, drawn as a laptop; an
// SSH host or a Radius machine is Remote, drawn by its name, as neither Pi nor Radius says what a machine is (a name
// with "steam" a Steam Deck, with "raspberry", "rasp" or "rpi" a Raspberry Pi, else a server), except a Radius machine
// named as a VM or a cloud machine ("vm", "cloud"), which is Cloud; a machine of any other kind (a cloud plugin's) is
// Cloud. A machine whose kind isn't known yet is Remote until it is. Renaming a machine in Pi (its Settings) changes
// its name everywhere, so its look too.

/** Where a machine is listed: on this computer, reached over the network, or a cloud's. */
export type MachineSection = "local" | "remote" | "cloud";

/** What a machine's icon shows. */
export type MachineLook = "device" | "server" | "steam" | "raspberry" | "cloud";

/** A machine's section and look. */
export type MachineKind = { readonly section: MachineSection; readonly look: MachineLook };

/** Pi's machine kinds the layout knows by name: This device, an SSH host, a Radius machine. */
export const THIS_DEVICE_KIND = "pi.environments.this-device";
export const SSH_HOST_KIND = "pi.ssh.host";
export const RADIUS_MACHINE_KIND = "pi.radius.machine";

const STEAM = /steam/i;
const RASPBERRY = /raspberry|rasp|(?:^|[^a-z])rpi(?:$|[^a-z])/i;
const CLOUD = /cloud|(?:^|[^a-z])vm(?:$|[^a-z])/i;

/**
 * Machine `name`'s section and look: `here` whether it is This device, `kind` its thing's kind (`undefined` while
 * unknown); see the file's head.
 */
export function machineKind(name: string, here: boolean, kind: string | undefined): MachineKind {
	if (here || kind === THIS_DEVICE_KIND) return { section: "local", look: "device" };
	const remote = kind === undefined || kind === SSH_HOST_KIND || kind === RADIUS_MACHINE_KIND;
	if (!remote || (kind === RADIUS_MACHINE_KIND && CLOUD.test(name))) return { section: "cloud", look: "cloud" };
	if (STEAM.test(name)) return { section: "remote", look: "steam" };
	if (RASPBERRY.test(name)) return { section: "remote", look: "raspberry" };
	return { section: "remote", look: "server" };
}

/** The sections in the order the machine picker lists them. */
export const SECTIONS: readonly MachineSection[] = ["local", "remote", "cloud"];

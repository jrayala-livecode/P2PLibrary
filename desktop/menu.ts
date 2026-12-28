import { Menu, type MenuItemConstructorOptions } from "electron";

export type MenuActions = {
  openSettings: () => void;
  openData: () => void;
  openLog: () => void;
};

export function installMenu(actions: MenuActions): void {
  const mac = process.platform === "darwin";
  const template: MenuItemConstructorOptions[] = [
    ...(mac ? [{ role: "appMenu" as const }] : []),
    {
      label: "P2PLibrary",
      submenu: [
        { label: "Settings…", accelerator: "CmdOrCtrl+,", click: actions.openSettings },
        { type: "separator" },
        { label: "Open data folder", click: actions.openData },
        { label: "Open Soulseek log", click: actions.openLog },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

import * as vscode from "vscode";
import * as path from "path";

// import * as path  from "path";
// Use helper function to safely get positron api if it exists
import { tryAcquirePositronApi, inPositron } from "@posit-dev/positron";


export function activate(context: vscode.ExtensionContext) {
  const openTerminal = vscode.commands.registerCommand("loose-rock.openTerminal", async(uri) => {
    const positron = tryAcquirePositronApi();

    let relativePath = {folder: "", path: ""};
    relativePath = await packageUri(uri);

    if (positron === undefined) {
      // Create a new terminal with the selected directory as CWD
      const terminal = vscode.window.createTerminal({
          name: `R ${relativePath.folder}`,
              shellPath: "/usr/bin/R",
          shellArgs: ["--no-save", "--no-restore"],
          cwd: relativePath.path
      });

      terminal.show();
      vscode.window.showInformationMessage(`R opened at: ${relativePath.path}`);
      return;
    }

    const runtimes = await positron.runtime.getRegisteredRuntimes();
    const ses = await positron.runtime.startLanguageRuntime(runtimes[0].runtimeId, `R ${relativePath.folder}`);
    // Execute code in the active runtime

    const sessions = await positron.runtime.getActiveSessions();
    const aa = await positron.runtime.getForegroundSession();
    const session = sessions[sessions.length - 1];
    const ab = await positron.runtime.getForegroundSession()

    session.updateSessionName(`R ${relativePath.folder}`)

    session
      .restart(relativePath.folder)
      .then(() => {
        // Do nothing
      })
  });

  const document = vscode.commands.registerCommand("loose-rock.insertDevtoolsDocument", () => {
    const positron = tryAcquirePositronApi();

    if (positron === undefined) {
      vscode.window.showInformationMessage("Failed to find positron api");
      return;
    }

    const relativePath = findPackageRelativePath();

    sendToTerminal("devtools::document", relativePath ? relativePath : "");
  });

  const load_all = vscode.commands.registerCommand("loose-rock.insertLoadAll", () => {
    const relativePath = findPackageRelativePath();

    sendToTerminal("pkgload::load_all", relativePath ? relativePath : "");

  });

const lint_file = vscode.commands.registerCommand("loose-rock.insertLintFile", () => {
    const relativePath = findEditorPath();
    sendToTerminal("lintr::lint", relativePath ? relativePath : "");
  });

  const style_file = vscode.commands.registerCommand("loose-rock.insertStyleFile", () => {
    const relativePath = findEditorPath();
    sendToTerminal("styler::style_file", relativePath ? relativePath : "");
  });

  const test = vscode.commands.registerCommand("loose-rock.insertTest", () => {
    const relativePath = findPackageRelativePath();

    sendToTerminal("devtools::test", relativePath ? relativePath : "");

  });

  const test_active = vscode.commands.registerCommand("loose-rock.insertTestActiveFile", () => {
    const relativePath = findEditorPath();
    sendToTerminal("devtools::test_active_file", relativePath ? relativePath : "");
  });

  async function packageUri(uri: any) {
    if (!uri) {
        const activeEditor = vscode.window.activeTextEditor;
        if (activeEditor) {
            uri = activeEditor.document.uri;
            // Get the directory of the file
            const fileDir = vscode.Uri.file(path.dirname(uri.fsPath));
            uri = fileDir;
        } else {
            // No active editor, show error message
            vscode.window.showErrorMessage('No file is currently open');
            return {folder: "", path: ""};
        }
    }

    // If URI is a file, get its directory
    let fsPath: string = uri.fsPath;
    const stats = await vscode.workspace.fs.stat(uri);
    if (stats.type === vscode.FileType.File) {
        fsPath = path.dirname(fsPath);
    }

    const dirName = vscode.workspace.asRelativePath(fsPath);

    return { folder: dirName, path: fsPath };
  }

    function findEditorPath() {
    const editor = vscode.window.activeTextEditor;

    if (!editor) {
        vscode.window.showErrorMessage("No active file.");
        return;
    }

    return editor.document.uri.fsPath;
  }


  function findPackageRelativePath() {
    const editor = vscode.window.activeTextEditor;

    if (!editor) {
        vscode.window.showErrorMessage("No active file.");
        return;
    }

    const filePath = editor.document.uri.fsPath;

    const workscapeUri = vscode.workspace.getWorkspaceFolder(editor.document.uri);
    if (!workscapeUri) {
        return "."; // return current directory if no workspace found
    }

    const workspaceFolder = vscode.workspace.workspaceFolders?.[workscapeUri.index];

    const fileDir = path.dirname(filePath);
    const workspacePath = workspaceFolder ? workspaceFolder.uri.fsPath : "";

    if (!workspaceFolder) {
        vscode.window.showErrorMessage("No workspace open. Using file's directory instead.");
        return fileDir;
    }

    // Compute the path of active file relative to the workspace root
    const relativePath = vscode.workspace.asRelativePath(filePath, false);

    let packagePath;
    if (!relativePath || relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
        // filePath is outside workspace — use the file's own folder
        packagePath = fileDir;
    } else {
        // file is inside workspace — get first-level folder
        const parts = relativePath.split(path.sep);

        if (parts.length === 0) {
            vscode.window.showErrorMessage("Couldn't determine folder after workspace root.");
            return;
        }

        const firstLevelFolder = parts[0];
        packagePath = path.join(workspacePath, firstLevelFolder);
    }
    return packagePath;
  }

  function sendToTerminal(functionName: string, packagePath: string) {
    const commandText = `${functionName}("${packagePath.replace(/\\/g, "/")}")`;

    const positron = tryAcquirePositronApi();

    if (positron === undefined) {
      const terminal = vscode.window.activeTerminal;
      if (terminal !== undefined) {
          terminal.show();
        terminal.sendText(commandText);
      }
      // TODO: If no terminal is active, create a new one

      vscode.window.showInformationMessage(`Sent: ${commandText}`);
    } else {
      positron.runtime.executeCode("r", commandText, true);
    }
  }

  context.subscriptions.push(openTerminal);
  context.subscriptions.push(document);
  context.subscriptions.push(load_all);
  context.subscriptions.push(test);
  context.subscriptions.push(test_active);
  context.subscriptions.push(lint_file);
  context.subscriptions.push(style_file);
}

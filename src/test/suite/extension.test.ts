import * as assert from 'assert';
import * as vscode from 'vscode';
import * as sinon from 'sinon';
import { TestUtils } from '../helpers/testUtils';

suite('Extension Test Suite', () => {
	let testUtils: TestUtils;

	suiteSetup(async () => {
		// Activate extension before running tests
		const ext = vscode.extensions.getExtension('averissimo.loose-rock');
		if (ext && !ext.isActive) {
			await ext.activate();
		}
	});

	setup(() => {
		testUtils = new TestUtils();
		testUtils.setup();
	});

	teardown(() => {
		testUtils.teardown();
	});

	test('Extension should be present', () => {
		assert.ok(vscode.extensions.getExtension('averissimo.loose-rock'));
	});

	test('Should register loose-rock.demo command', async () => {
		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes('loose-rock.demo'), 'Command loose-rock.demo should be registered');
	});

	test('Demo command should show information message', async () => {
		const showInfoStub = testUtils.stubShowInformationMessage();
		showInfoStub.resolves();

		await vscode.commands.executeCommand('loose-rock.demo');

		assert.ok(showInfoStub.calledOnce);
		assert.ok(showInfoStub.calledWith(sinon.match.string));
	});
});
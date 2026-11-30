import { getOpenedDevices, ProductModelId, requestAccess, setupShuttle, Shuttle } from 'shuttle-webhid'

function appendLog(str: string) {
	const logElm = document.getElementById('log')
	if (logElm) {
		logElm.textContent = `${str}\n${logElm.textContent ?? ''}`
	}
}

function setText(id: string, value: string) {
	const element = document.getElementById(id)
	if (element) element.textContent = value
}

function setRotation(id: string, degrees: number) {
	const element = document.getElementById(id)
	if (element instanceof SVGElement) element.setAttribute('transform', `rotate(${degrees} 240 232)`)
}

function resetDisplay(message: string) {
	setText('visualizer-status', message)
	setText('shuttle-value', '—')
	setText('jog-value', '—')
	setText('buttons-value', '—')
	setRotation('shuttle-indicator', 0)
	setRotation('jog-indicator', 0)
	for (let index = 0; index < 5; index++) {
		document.getElementById(`button-${index}`)?.setAttribute('data-pressed', 'false')
	}
}

function setVisualizerVisible(visible: boolean) {
	const visualizer = document.getElementById('visualizer')
	if (visualizer) visualizer.hidden = !visible
}

let currentShuttle: Shuttle | null = null
let jogSteps = 0
let jogBaselineEstablished = false
let shuttlePosition = 0
const pressedButtons = new Set<number>()

function resetDeviceState() {
	jogSteps = 0
	jogBaselineEstablished = false
	shuttlePosition = 0
	pressedButtons.clear()
	resetDisplay('Move a control to show its state.')
}

async function openDevice(device: HIDDevice): Promise<void> {
	const shuttle = await setupShuttle(device)
	currentShuttle = shuttle
	const isXpress = shuttle.info.productModelId === ProductModelId.ShuttleXpress

	setText('device-name', shuttle.info.name)
	setText('status', `Connected to ${shuttle.info.name}.`)
	setVisualizerVisible(isXpress)
	resetDeviceState()
	appendLog(`Connected to "${shuttle.info.name}"`)

	shuttle.on('error', (error) => {
		appendLog(`Error: ${error}`)
		setText('status', `Device error: ${error}`)
	})
	shuttle.on('disconnected', () => {
		appendLog(`Disconnected from "${shuttle.info.name}"`)
		if (currentShuttle !== shuttle) return
		currentShuttle = null
		setText('device-name', 'None')
		setText('status', 'No device connected.')
		setVisualizerVisible(false)
		resetDeviceState()
	})
	shuttle.on('down', (keyIndex: number) => {
		appendLog(`Button ${keyIndex + 1} down`)
		if (!isXpress || keyIndex < 0 || keyIndex >= 5) return
		pressedButtons.add(keyIndex)
		document.getElementById(`button-${keyIndex}`)?.setAttribute('data-pressed', 'true')
		setText(
			'buttons-value',
			[...pressedButtons]
				.map((index) => index + 1)
				.sort((a, b) => a - b)
				.join(', ')
		)
	})
	shuttle.on('up', (keyIndex: number) => {
		appendLog(`Button ${keyIndex + 1} up`)
		if (!isXpress || keyIndex < 0 || keyIndex >= 5) return
		pressedButtons.delete(keyIndex)
		document.getElementById(`button-${keyIndex}`)?.setAttribute('data-pressed', 'false')
		setText(
			'buttons-value',
			pressedButtons.size > 0
				? [...pressedButtons]
						.map((index) => index + 1)
						.sort((a, b) => a - b)
						.join(', ')
				: 'None'
		)
	})
	shuttle.on('jog', (delta, value) => {
		appendLog(`jog ${delta} ${value}`)
		if (!isXpress) return
		if (jogBaselineEstablished) jogSteps += delta
		else jogBaselineEstablished = true
		setText('jog-value', `${jogSteps > 0 ? '+' : ''}${jogSteps} detents · raw ${value}`)
		// Ten detents per revolution (36° each) was confirmed on a physical Xpress.
		setRotation('jog-indicator', jogSteps * 36)
	})
	shuttle.on('shuttle', (value) => {
		appendLog(`shuttle ${value}`)
		if (!isXpress) return
		shuttlePosition = value
		setText('shuttle-value', value === 0 ? '0 · centered' : `${value > 0 ? '+' : ''}${value}`)
		// This is an illustrative movement scale, not a physical angle calibration.
		setRotation('shuttle-indicator', shuttlePosition * 15)
	})
}

async function closeCurrentShuttle(): Promise<void> {
	if (!currentShuttle) return
	const shuttle = currentShuttle
	appendLog(`Closing "${shuttle.info.name}"`)
	await shuttle.close()
	if (currentShuttle === shuttle) {
		currentShuttle = null
		setText('device-name', 'None')
		setText('status', 'No device connected.')
		setVisualizerVisible(false)
		resetDeviceState()
	}
	appendLog('Closed device')
}

window.addEventListener('load', () => {
	appendLog('Page loaded')
	// Attempt to open a previously selected device:
	getOpenedDevices()
		.then((devices) => {
			if (devices.length > 0) {
				appendLog(`"${devices[0].productName}" already granted in a previous session`)
				openDevice(devices[0]).catch((error: unknown) => appendLog(`Could not open device: ${error}`))
			}
		})
		.catch((error: unknown) => appendLog(`Could not check previously granted devices: ${error}`))
})

const consentButton = document.getElementById('consent-button')
consentButton?.addEventListener('click', () => {
	void (async () => {
		try {
			if (currentShuttle) await closeCurrentShuttle()
			appendLog('Asking user for permissions...')
			const devices = await requestAccess()
			if (devices.length === 0) {
				appendLog('No device was selected')
				return
			}
			appendLog(`Access granted to "${devices[0].productName}"`)
			await openDevice(devices[0])
		} catch (error) {
			appendLog(`No device access granted: ${error}`)
		}
	})()
})

const closeButton = document.getElementById('close-button')
closeButton?.addEventListener('click', () => {
	void closeCurrentShuttle().catch((error: unknown) => appendLog(`Could not close device: ${error}`))
})

import path from 'path'
import { desktopCapturer } from 'electron'
import { BrowserWindow } from 'electron'
import { DesktopCapturerSource } from 'electron'

/**
 * @function pickDisplayMediaSource
 * @since 1.0.0
 */
export async function pickDisplayMediaSource(parent: BrowserWindow | null): Promise<DesktopCapturerSource | null> {

	let sources = await desktopCapturer.getSources({
		types: ['screen', 'window'],
		thumbnailSize: ThumbnailSize,
		fetchWindowIcons: true
	})

	// Nothing to choose from, the request is shared or denied right away.

	if (sources.length <= 1) {
		return sources[0] ?? null
	}

	return new Promise(resolve => {

		let settled = false

		let picker = new BrowserWindow({

			parent: parent ?? undefined,
			modal: parent != null,
			width: 800,
			height: 600,
			minWidth: 520,
			minHeight: 400,
			show: false,
			title: 'Choose What to Share',
			minimizable: false,
			maximizable: false,
			fullscreenable: false,
			autoHideMenuBar: true,
			backgroundColor: '#161b22',

			webPreferences: {
				preload: path.join(process.env.root, 'dist', 'libs', 'display-media', 'DisplayMediaPickerPreload.js'),
				nodeIntegration: false,
				contextIsolation: true,
				sandbox: true,
				devTools: process.env.DEV == '1',
			}
		})

		picker.setMenu(null)

		/**
		 * @function finish
		 * @since 1.0.0
		 * @hidden
		 */
		function finish(source: DesktopCapturerSource | null) {

			if (settled) {
				return
			}

			settled = true

			resolve(source)

			if (picker.isDestroyed() == false) {
				picker.close()
			}
		}

		picker.webContents.ipc.on('display-media-picker:select', (event, id: string) => {
			finish(sources.find(source => source.id == id) ?? null)
		})

		picker.webContents.ipc.on('display-media-picker:cancel', () => {
			finish(null)
		})

		picker.on('closed', () => {
			finish(null)
		})

		// The page never navigates or opens anything, the sources are its only
		// input.

		picker.webContents.on('will-navigate', event => event.preventDefault())
		picker.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

		picker.webContents.once('did-finish-load', () => {
			picker.webContents.send('display-media-picker:sources', sources.map(toPickerSource))
			picker.show()
		})

		picker.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(PickerPage))
	})
}

//------------------------------------------------------------------------------
// Private API
//------------------------------------------------------------------------------

/**
 * @function toPickerSource
 * @since 1.0.0
 * @hidden
 */
function toPickerSource(source: DesktopCapturerSource) {

	// Minimized windows have no thumbnail, the page shows their icon instead.

	let thumbnail = source.thumbnail.isEmpty() ? null : source.thumbnail.toDataURL()
	let icon = source.appIcon && source.appIcon.isEmpty() == false ? source.appIcon.toDataURL() : null

	return {
		id: source.id,
		name: source.name,
		type: source.id.startsWith('screen:') ? 'screen' : 'window',
		thumbnail,
		icon
	}
}

//------------------------------------------------------------------------------
// Constants
//------------------------------------------------------------------------------

/**
 * @const ThumbnailSize
 * @since 1.0.0
 * @hidden
 */
const ThumbnailSize = {
	width: 320,
	height: 180
}

/**
 * @const PickerPage
 * @since 1.0.0
 * @hidden
 */
const PickerPage = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>Choose What to Share</title>
<style>

	:root {
		color-scheme: dark;
		--background: #161b22;
		--surface: #1f2630;
		--surface-hover: #273040;
		--border: #2f3a48;
		--text: #e6edf3;
		--text-muted: #8b98a8;
		--accent: #3b82f6;
	}

	* {
		box-sizing: border-box;
	}

	html, body {
		margin: 0;
		height: 100%;
	}

	body {
		display: flex;
		flex-direction: column;
		background: var(--background);
		color: var(--text);
		font: 14px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
		user-select: none;
	}

	.head {
		padding: 24px 24px 8px;
	}

	.head h1 {
		margin: 0 0 4px;
		font-size: 18px;
		font-weight: 600;
	}

	.head p {
		margin: 0;
		color: var(--text-muted);
	}

	.body {
		flex: 1;
		overflow-y: auto;
		padding: 16px 24px;
	}

	.body h2 {
		margin: 8px 0 12px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--text-muted);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 12px;
		margin-bottom: 24px;
	}

	.tile {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 8px;
		border: 2px solid transparent;
		border-radius: 8px;
		background: var(--surface);
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.tile:hover {
		background: var(--surface-hover);
	}

	.tile.selected {
		border-color: var(--accent);
	}

	.tile:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}

	.tile-image {
		display: flex;
		align-items: center;
		justify-content: center;
		aspect-ratio: 16 / 9;
		border-radius: 4px;
		background: #0d1117;
		overflow: hidden;
	}

	.tile-image img {
		max-width: 100%;
		max-height: 100%;
	}

	.tile-image img.icon {
		width: 48px;
		height: 48px;
	}

	.tile-name {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.tile-name img {
		width: 16px;
		height: 16px;
		flex: none;
	}

	.tile-name span {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.foot {
		display: flex;
		justify-content: flex-end;
		gap: 12px;
		padding: 16px 24px;
		border-top: 1px solid var(--border);
	}

	.foot button {
		padding: 8px 20px;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface);
		color: var(--text);
		font: inherit;
		cursor: pointer;
	}

	.foot button.primary {
		border-color: var(--accent);
		background: var(--accent);
		color: #fff;
	}

	.foot button:disabled {
		opacity: 0.5;
		cursor: default;
	}

</style>
</head>
<body>

	<div class="head">
		<h1>Choose What to Share</h1>
		<p>Pick a screen, or a single window such as the browser playing your stream.</p>
	</div>

	<div class="body" id="body"></div>

	<div class="foot">
		<button type="button" id="cancel">Cancel</button>
		<button type="button" id="share" class="primary" disabled>Share</button>
	</div>

<script>

	let selected = null

	let body = document.getElementById('body')
	let share = document.getElementById('share')
	let cancel = document.getElementById('cancel')

	function select(id, tile) {
		selected = id
		for (let entry of document.querySelectorAll('.tile')) {
			entry.classList.toggle('selected', entry == tile)
		}
		share.disabled = false
	}

	function createImage(src, className) {
		let img = document.createElement('img')
		img.src = src
		if (className) {
			img.className = className
		}
		return img
	}

	function createTile(source) {

		let tile = document.createElement('button')
		tile.type = 'button'
		tile.className = 'tile'

		let image = document.createElement('div')
		image.className = 'tile-image'

		if (source.thumbnail) {
			image.appendChild(createImage(source.thumbnail))
		} else if (source.icon) {
			image.appendChild(createImage(source.icon, 'icon'))
		}

		let name = document.createElement('div')
		name.className = 'tile-name'

		if (source.icon && source.thumbnail) {
			name.appendChild(createImage(source.icon))
		}

		let label = document.createElement('span')
		label.textContent = source.name
		label.title = source.name
		name.appendChild(label)

		tile.appendChild(image)
		tile.appendChild(name)

		tile.addEventListener('click', () => select(source.id, tile))
		tile.addEventListener('dblclick', () => window.picker.select(source.id))

		return tile
	}

	function createSection(title, sources) {

		if (sources.length == 0) {
			return
		}

		let heading = document.createElement('h2')
		heading.textContent = title

		let grid = document.createElement('div')
		grid.className = 'grid'

		for (let source of sources) {
			grid.appendChild(createTile(source))
		}

		body.appendChild(heading)
		body.appendChild(grid)
	}

	share.addEventListener('click', () => {
		if (selected) {
			window.picker.select(selected)
		}
	})

	cancel.addEventListener('click', () => {
		window.picker.cancel()
	})

	document.addEventListener('keydown', event => {

		if (event.key == 'Escape') {
			window.picker.cancel()
		}

		if (event.key == 'Enter' && selected) {
			event.preventDefault()
			window.picker.select(selected)
		}
	})

	window.picker.onSources(sources => {

		createSection('Screens', sources.filter(source => source.type == 'screen'))
		createSection('Windows', sources.filter(source => source.type == 'window'))

		let first = document.querySelector('.tile')
		if (first) {
			first.focus()
		}
	})

</script>
</body>
</html>`

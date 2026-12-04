const { ipcRenderer, contextBridge } = require('electron');

/**
 * @const picker
 * @since 1.0.0
 */
contextBridge.exposeInMainWorld('picker', {

	/**
	 * @function onSources
	 * @since 1.0.0
	 */
	onSources(listener: (sources: Array<any>) => void) {
		ipcRenderer.once('display-media-picker:sources', (event: any, sources: Array<any>) => listener(sources))
	},

	/**
	 * @function select
	 * @since 1.0.0
	 */
	select(id: string) {
		ipcRenderer.send('display-media-picker:select', id)
	},

	/**
	 * @function cancel
	 * @since 1.0.0
	 */
	cancel() {
		ipcRenderer.send('display-media-picker:cancel')
	}

})

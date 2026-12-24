import * as THREE from 'three'

const [WIDTH, HEIGHT] = [960, 540]

/**
 * Браузер не отдаёт кадры некоторых видео в WebGL (Safari и любое видео с чужого сайта). Тогда экран зала
 * становится прозрачным, а сам <video> лежит под canvas и повёрнут в пространстве точно как этот экран.
 * Так же показываем трейлер с YouTube: вместо <video> передаём блок с его плеером.
 */
export function createFilmWindow(hall, video) {
  const { screen } = hall
  const geometry = new THREE.PlaneGeometry(screen.width, screen.height)
  const material = new THREE.MeshBasicMaterial({ color: '#000', opacity: 0, transparent: true, blending: THREE.NoBlending, toneMapped: false })
  const hole = new THREE.Mesh(geometry, material)
  hole.position.set(0, screen.y, screen.z + 0.01)
  // Раньше воды, дождя и лепестков: они рисуются поверх фильма.
  hole.renderOrder = -10
  hole.visible = false
  hall.scene.add(hole)

  Object.assign(video.style, { position: 'absolute', left: 0, top: 0, width: `${WIDTH}px`, height: `${HEIGHT}px`, transformOrigin: '0 0' })
  const toPlane = new THREE.Matrix4().set(
    screen.width / WIDTH, 0, 0, -screen.width / 2,
    0, -screen.height / HEIGHT, 0, screen.height / 2,
    0, 0, 1, 0,
    0, 0, 0, 1)
  const toPixels = new THREE.Matrix4()
  const matrix = new THREE.Matrix4()
  return {
    update(isShown, camera, { clientWidth: width, clientHeight: height }) {
      hole.visible = isShown
      video.style.visibility = isShown ? 'visible' : 'hidden'
      if (!isShown) return
      camera.updateMatrixWorld()
      hole.updateMatrixWorld()
      toPixels.set(width / 2, 0, 0, width / 2, 0, -height / 2, 0, height / 2, 0, 0, 1, 0, 0, 0, 0, 1)
      matrix.multiplyMatrices(toPixels, camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(hole.matrixWorld).multiply(toPlane)
      const e = matrix.elements
      // Глубина на странице не нужна.
      e[2] = e[6] = e[14] = 0
      e[10] = 1
      video.style.transform = `matrix3d(${e.map((value) => value.toFixed(8)).join()})`
    },
    dispose() {
      for (const name of ['position', 'left', 'top', 'width', 'height', 'transformOrigin', 'transform', 'visibility']) video.style[name] = ''
      geometry.dispose()
      material.dispose()
    },
  }
}

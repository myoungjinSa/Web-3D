import * as THREE from 'three'
import type { TextureKernel } from './kernel-picker'

export async function loadKernelTexture(kernel: TextureKernel, file: File, maxSize: number) {
  const bitmap = await createImageBitmap(file)
  let width, height, pixels
  try {
    if (bitmap.width > maxSize || bitmap.height > maxSize) {
      throw new Error(`이미지의 가로와 세로는 각각 ${maxSize}px 이하여야 합니다.`)
    }
    width = bitmap.width
    height = bitmap.height
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('이미지를 읽을 2D 캔버스를 초기화하지 못했습니다.')
    context.drawImage(bitmap, 0, 0)
    pixels = context.getImageData(0, 0, width, height).data
  } finally {
    bitmap.close()
  }

  const source = kernel._malloc(pixels.byteLength)
  const destination = kernel._malloc(pixels.byteLength)
  let data
  try {
    if (!source || !destination) throw new Error('텍스처 메모리가 부족합니다.')
    kernel.HEAPU8.set(pixels, source)
    if (!kernel._prepare_texture(source, destination, width, height)) {
      throw new Error('MJKernel에서 텍스처를 처리하지 못했습니다.')
    }
    data = kernel.HEAPU8.slice(destination, destination + pixels.byteLength)
  } finally {
    kernel._free(destination)
    kernel._free(source)
  }

  const texture = new THREE.DataTexture(data, width, height)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

#include "Picture.h"

extern "C" int prepare_texture(void* sourcePixels, void* texturePixels, int width, int height) {
    if (!sourcePixels || !texturePixels || width <= 0 || height <= 0 ||
        width > 4096 || height > 4096) {
        return 0;
    }

    Image::Picture source;
    Image::Picture texture;
    const int pitch = width * 4;
    const auto format = Image::ePixelFormat::PIXEL_FORMAT_RGBA;
    const auto colorSpace = Image::eColorSpace::COLOR_SPACE_sRGB;
    source.Bind(sourcePixels, width, height, pitch, format, colorSpace);
    texture.Bind(texturePixels, width, height, pitch, format, colorSpace);
    // Canvas rows start at the top, while the texture's first row maps to v = 0.
    return texture.BltFast(source, true);
}

-- Rebuild the clipped texture while preserving the original tile, placement and lighting.
-- Uses Aseprite's documented Image, Cel, Layer and transaction APIs.
local sprite = app.sprite
if not sprite then app.alert('Open one of the wood lighting templates first.'); return end
if sprite.colorMode ~= ColorMode.RGB then
  app.alert('Keep this template in RGB color mode while editing its transparent lighting.'); return
end
local sourceLayer, maskLayer, outputLayer
for _, layer in ipairs(sprite.layers) do
  if layer.name == 'Texture source (edit here)' then sourceLayer = layer end
  if layer.name == 'Wood area mask' then maskLayer = layer end
  if layer.name == 'Texture (clipped)' then outputLayer = layer end
end
if not sourceLayer or not maskLayer or not outputLayer then
  app.alert('This file needs the original Texture source, Wood area mask and Texture (clipped) layers.'); return
end
local frame = app.frame.frameNumber
local source = sourceLayer:cel(frame)
local mask = maskLayer:cel(frame)
if not source or not mask then app.alert('The current frame needs a source texture and a wood mask.'); return end
local image, matte = source.image, mask.image
local output = Image(sprite.width, sprite.height, ColorMode.RGB)
output:clear()
for y = 0, sprite.height - 1 do
  for x = 0, sprite.width - 1 do
    local mx, my = x-mask.position.x, y-mask.position.y
    if mx >= 0 and my >= 0 and mx < matte.width and my < matte.height
       and app.pixelColor.rgbaA(matte:getPixel(mx, my)) > 0 then
      local tx = (x-source.position.x) % image.width
      local ty = (y-source.position.y) % image.height
      output:drawPixel(x, y, image:getPixel(tx, ty))
    end
  end
end
app.transaction('Refresh wood texture', function()
  local cel = outputLayer:cel(frame)
  if cel then cel.image = output; cel.position = Point(0, 0)
  else sprite:newCel(outputLayer, frame, output, Point(0, 0)) end
  sourceLayer.isVisible = false
  maskLayer.isVisible = false
  outputLayer.isVisible = true
end)
app.layer = outputLayer
app.refresh()

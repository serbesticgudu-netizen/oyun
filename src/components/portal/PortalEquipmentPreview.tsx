import { Suspense } from 'react'
import PortalModelBoundary, { PortalModelError } from './PortalModelBoundary'
import { TheiaModal } from '@/components/ui/TheiaModal'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Stage, useGLTF } from '@react-three/drei'

function EquipmentModel({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} />
}

export default function PortalEquipmentPreview({ name, description, modelUrl, imageSlot, onClose }: {
  name: string
  description: string
  modelUrl?: string | null
  imageSlot?: React.ReactNode
  onClose: () => void
}) {
  return (
    <TheiaModal title={name} onClose={onClose}>
      {modelUrl ? (
        <PortalModelBoundary>
          <div className="theia-bust">
            <Canvas fallback={<PortalModelError />} camera={{ position: [0, 0, 5] }} dpr={[1, 1.5]}>
              <ambientLight intensity={0.4} />
              <pointLight position={[5, 5, 5]} intensity={1.5} color="#e4ac6b" />
              <Suspense fallback={null}>
                <Stage environment="city" intensity={0.5}><EquipmentModel url={modelUrl} /></Stage>
              </Suspense>
              <OrbitControls enableZoom={false} enablePan={false} />
            </Canvas>
          </div>
        </PortalModelBoundary>
      ) : imageSlot}
      <p>{description}</p>
    </TheiaModal>
  )
}

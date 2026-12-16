import { useEffect, useRef, Suspense } from 'react'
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
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])

  return (
    <dialog ref={dialog} className="theia-modal" aria-label={name} onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="theia-modal-inner">
        <header><h2>{name}</h2><button autoFocus aria-label="Önizlemeyi kapat" onClick={onClose}>×</button></header>
        {modelUrl ? (
          <div className="theia-bust">
            <Canvas camera={{ position: [0, 0, 5] }} dpr={[1, 1.5]}>
              <ambientLight intensity={0.4} />
              <pointLight position={[5, 5, 5]} intensity={1.5} color="#e4ac6b" />
              <Suspense fallback={null}>
                <Stage environment="city" intensity={0.5}><EquipmentModel url={modelUrl} /></Stage>
              </Suspense>
              <OrbitControls enableZoom={false} enablePan={false} />
            </Canvas>
          </div>
        ) : imageSlot}
        <p>{description}</p>
      </div>
    </dialog>
  )
}

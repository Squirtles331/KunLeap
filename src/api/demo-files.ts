import type { UnCancelToken, UnOnProgress } from '@uni-helper/uni-network'
import { bearer, demoClient, DemoError, demoMock, readDemoResult } from '../network/demo'
import { useDemoSession } from '../stores/demo-session'
import { demoFileLimit } from '../types/demo-task'
import type { DemoFile } from '../types/demo-task'
import { isDemoFileId, isDemoFileName, readDemoFile } from './demo-response'

export type DemoUpload = {
  name: string
  size: number
  path: string
}

export function uploadDemoFile(file: DemoUpload, cancelToken: UnCancelToken, progress: UnOnProgress): Promise<DemoFile> {
  const session = useDemoSession()
  return session.withEditor(async (token) => {
    if (file.path.length === 0 || !isDemoFileName(file.name) || !Number.isSafeInteger(file.size) || file.size < 0) {
      throw new DemoError('business', 'INVALID_FILE', '请选择有效的演示文件')
    }
    if (file.size > demoFileLimit) {
      throw new DemoError('business', 'FILE_TOO_LARGE', '文件超过 2 MiB')
    }
    cancelToken.throwIfRequested()
    const result = await demoClient().upload('/files', {
      headers: bearer(token), filePath: file.path, name: 'file', cancelToken, onUploadProgress: progress,
    })
    const receipt = readDemoResult(result.data, readDemoFile)
    if (receipt.name !== file.name || receipt.size !== file.size) {
      throw new DemoError('business', 'FILE_MISMATCH', '上传回执与所选文件不符，请重新选择')
    }
    return receipt
  })
}

function invalidDownload(): DemoError {
  return new DemoError('business', 'INVALID_DOWNLOAD', '下载文件与预期不符，请重新下载')
}

export function releaseDownload(path: string): void {
  // #ifdef WEB
  if (path.startsWith('blob:')) URL.revokeObjectURL(path)
  // #endif
}

async function downloadedSize(path: string): Promise<number> {
  // #ifdef WEB
  // 只读取下载适配器创建的本地 Blob，绝不跟随响应中的网络地址。
  if (!path.startsWith('blob:' + window.location.origin + '/')) throw invalidDownload()
  const body = await (await window.fetch(path)).blob()
  const mime = body.type.split(';')[0]?.trim() ?? ''
  if (mime === 'application/json' || mime === 'text/html' || mime.endsWith('+json')) throw invalidDownload()
  return body.size
  // #endif
  // #ifdef APP-ANDROID || APP-IOS || MP-WEIXIN
  return new Promise<number>((resolve, reject) => {
    uni.getFileSystemManager().getFileInfo({
      filePath: path,
      success: result => { resolve(result.size) },
      fail: () => { reject(invalidDownload()) },
    })
  })
  // #endif
}

export async function downloadDemoFile(file: DemoFile | null, cancelToken: UnCancelToken, progress: UnOnProgress): Promise<string> {
  if (file !== null && !isDemoFileId(file.id)) throw invalidDownload()
  const id = file === null ? 'sample' : file.id
  const expected = file === null ? (demoMock ? 128 * 1024 : null) : file.size
  let path = ''
  try {
    return await useDemoSession().withAccess(async (token) => {
      cancelToken.throwIfRequested()
      const result = await demoClient().download('/files/' + encodeURIComponent(id), {
        headers: bearer(token), cancelToken, onDownloadProgress: progress,
      })
      path = result.tempFilePath ?? ''
      if (result.status !== 200 || path.length === 0) throw invalidDownload()
      const size = await downloadedSize(path)
      cancelToken.throwIfRequested()
      if (!Number.isSafeInteger(size) || size < 0 || size > demoFileLimit || (expected !== null && size !== expected)) {
        throw invalidDownload()
      }
      return path
    })
  } catch (error) {
    releaseDownload(path)
    throw error
  }
}

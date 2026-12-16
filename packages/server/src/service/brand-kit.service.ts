import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model } from 'mongoose'

import { BrandKitModel } from '@model'

@Injectable()
export class BrandKitService {
  constructor(
    @InjectModel(BrandKitModel.name)
    private readonly brandKitModel: Model<BrandKitModel>
  ) {}

  public async findByTeamId(teamId: string) {
    return this.brandKitModel.findOne({
      teamId
    })
  }

  public async findAllInTeams(teamIds: string[]) {
    return this.brandKitModel.find({
      teamId: {
        $in: teamIds
      }
    })
  }

  public async create(brandKit: BrandKitModel | any): Promise<string> {
    const result = await this.brandKitModel.create(brandKit)
    return result.id
  }

  // Clariyu: new forms start with the workspace's brand kit (logo, theme and custom CSS), the same thing clicking the
  // brand kit card in a form's Design > Theme applies. Undefined when the workspace has no brand kit yet.
  public async themeSettingsForTeam(teamId: string): Promise<Record<string, any> | undefined> {
    const brandKit = await this.findByTeamId(teamId)

    if (!brandKit?.theme || Object.keys(brandKit.theme).length === 0) {
      return undefined
    }

    return {
      ...(brandKit.logo ? { logo: brandKit.logo } : {}),
      theme: { ...brandKit.theme }
    }
  }

  public async update(teamId: string, updates: Record<string, any>): Promise<boolean> {
    const result = await this.brandKitModel.updateOne(
      {
        teamId
      },
      updates
    )
    return result.acknowledged
  }
}
